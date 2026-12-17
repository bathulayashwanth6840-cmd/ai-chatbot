import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import or_, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from .config import settings
from .database import SessionLocal, get_db, init_db
from .models import Customer, ResolutionFeedback, Ticket, TicketMessage
from .schemas import (
    AISuggestionOut,
    AssistantChatRequest,
    AssistantChatResponseOut,
    AssistantMemoryCreate,
    AssistantMemoryStoreOut,
    CustomerCreate,
    CustomerMemoryContextOut,
    CustomerOut,
    FeedbackCreate,
    FeedbackOut,
    InsightsOut,
    MessageCreate,
    MessageOut,
    RecurringPatternOut,
    StatusUpdate,
    SystemStatusOut,
    TicketCreate,
    TicketOut,
    TicketUpdate,
)
from .seed import seed_database_if_empty
from .services.llm_service import llm_service
from .services.memory_service import customer_bank_id, memory_service


def infer_category(product_name: str, subject: str) -> str:
    text = f"{product_name} {subject}".lower()
    if any(k in text for k in ("auth", "sso", "okta", "saml")):
        return "Authentication & SSO"
    if any(k in text for k in ("webhook", "api", "hmac")):
        return "Webhook & API"
    if any(k in text for k in ("sync", "connector")):
        return "Workspace Sync"
    if any(k in text for k in ("bill", "invoice")):
        return "Billing & Invoices"
    return "Performance"


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_database_if_empty(db)
    finally:
        db.close()
    yield
    await memory_service.aclose()


app = FastAPI(
    title="SupportIQ API",
    description="AI Customer Support Platform with SQLite, SQLAlchemy, Groq, and Real Hindsight Memory",
    version="0.3.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Global Error Handlers
# ---------------------------------------------------------------------------
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "error": "Validation Error",
            "detail": jsonable_encoder(exc.errors()),
        },
    )


@app.exception_handler(IntegrityError)
async def integrity_exception_handler(_request: Request, _exc: IntegrityError):
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={
            "error": "Database Conflict",
            "detail": "A record with this unique value already exists.",
        },
    )


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(_: Request, exc: SQLAlchemyError):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": "Database Error",
            "detail": str(exc),
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": "Request Error",
            "detail": exc.detail,
        },
    )


# ---------------------------------------------------------------------------
# Serialization Helpers
# ---------------------------------------------------------------------------
def _serialize_customer(db: Session, customer: Customer) -> CustomerOut:
    total_tickets = db.query(Ticket).filter(Ticket.customer_id == customer.id).count()
    return CustomerOut(
        id=customer.id,
        name=customer.name,
        email=customer.email,
        company=customer.company,
        plan=customer.plan,
        csat_score=customer.csat_score,
        total_tickets=total_tickets,
        created_at=customer.created_at,
    )


def _serialize_ticket(db: Session, ticket: Ticket) -> TicketOut:
    return TicketOut(
        id=ticket.id,
        customer_id=ticket.customer_id,
        customer=_serialize_customer(db, ticket.customer),
        subject=ticket.subject,
        description=ticket.description,
        product_name=ticket.product_name,
        product_version=ticket.product_version,
        category=ticket.category,
        status=ticket.status,
        priority=ticket.priority,
        assigned_agent=ticket.assigned_agent,
        is_recurring=ticket.is_recurring,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        messages=[MessageOut.model_validate(m) for m in ticket.messages],
        feedback_history=[
            FeedbackOut(
                id=f"fb-{fb.id}",
                outcome=fb.outcome,
                notes=fb.notes,
                submitted_by=fb.submitted_by,
                created_at=fb.created_at,
                memory_retained=False,
                memory_status="unavailable",
            )
            for fb in ticket.feedback_history
        ],
    )


def _get_ticket_owner_map(db: Session) -> dict[int, int]:
    return {tid: cid for tid, cid in db.query(Ticket.id, Ticket.customer_id).all()}


def _get_customer_names(db: Session) -> list[str]:
    return [name for (name,) in db.query(Customer.name).all() if name]


def _get_ticket_or_404(db: Session, ticket_id: int) -> Ticket:
    ticket = (
        db.query(Ticket)
        .options(
            joinedload(Ticket.customer),
            joinedload(Ticket.messages),
            joinedload(Ticket.feedback_history),
        )
        .filter(Ticket.id == ticket_id)
        .first()
    )
    if not ticket:
        raise HTTPException(status_code=404, detail=f"Ticket #{ticket_id} not found")
    return ticket


# ---------------------------------------------------------------------------
# Health & Status
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health_check(db: Session = Depends(get_db)):
    """Lightweight readiness/liveness probe for Render without hitting external LLM/memory quotas."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


@app.get("/api/status", response_model=SystemStatusOut)
async def get_status(db: Session = Depends(get_db)):
    db_ok = False
    db_err: str | None = None
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        db_err = str(exc)

    (groq_ok, groq_err), (hindsight_ok, hindsight_err) = await asyncio.gather(
        asyncio.to_thread(llm_service.check_connection),
        memory_service.check_connection(),
    )

    return SystemStatusOut(
        groq_connected=groq_ok,
        groq_configured=llm_service.is_configured,
        groq_error=groq_err,
        hindsight_connected=hindsight_ok,
        hindsight_configured=memory_service.is_configured,
        hindsight_base_url_configured=bool(settings.hindsight_base_url),
        hindsight_error=hindsight_err,
        database_connected=db_ok,
        database_error=db_err,
        groq_model=llm_service.active_model,
        memory_mode="hindsight_live" if hindsight_ok else "hindsight_disconnected",
    )


# ---------------------------------------------------------------------------
# Customers Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/customers", response_model=list[CustomerOut])
def list_customers(db: Session = Depends(get_db)):
    customers = db.query(Customer).order_by(Customer.created_at.desc()).all()
    return [_serialize_customer(db, c) for c in customers]


@app.post("/api/customers", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate, db: Session = Depends(get_db)):
    existing = db.query(Customer).filter(Customer.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Customer with email '{payload.email}' already exists.",
        )

    customer = Customer(
        name=payload.name.strip(),
        email=payload.email,
        company=payload.company.strip() or "Independent",
        plan=payload.plan.strip() or "Pro",
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return _serialize_customer(db, customer)


@app.get("/api/customers/{customer_id}/memory-context", response_model=CustomerMemoryContextOut)
async def get_customer_memory_context(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail=f"Customer #{customer_id} not found")

    ok, cust_items, org_items, err = await memory_service.get_customer_context(
        customer_id,
        ticket_owner_map=_get_ticket_owner_map(db),
        blocked_shared_names=_get_customer_names(db),
    )
    return CustomerMemoryContextOut(
        customer_id=customer_id,
        hindsight_available=ok,
        hindsight_error=err,
        customer_memories=cust_items,
        shared_memories=org_items,
    )


# ---------------------------------------------------------------------------
# Tickets Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/tickets", response_model=list[TicketOut])
def list_tickets(
    ticket_status: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Ticket).options(
        joinedload(Ticket.customer),
        joinedload(Ticket.messages),
        joinedload(Ticket.feedback_history),
    )

    if ticket_status and ticket_status != "all":
        query = query.filter(Ticket.status == ticket_status)

    if priority and priority != "all":
        if priority == "high_priority":
            query = query.filter(Ticket.priority.in_(["high", "urgent"]))
        else:
            query = query.filter(Ticket.priority == priority)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.join(Customer).filter(
            or_(
                Ticket.subject.ilike(pattern),
                Ticket.description.ilike(pattern),
                Ticket.product_name.ilike(pattern),
                Ticket.category.ilike(pattern),
                Ticket.assigned_agent.ilike(pattern),
                Customer.name.ilike(pattern),
                Customer.email.ilike(pattern),
                Customer.company.ilike(pattern),
            )
        )

    tickets = query.order_by(Ticket.updated_at.desc(), Ticket.id.desc()).all()
    return [_serialize_ticket(db, t) for t in tickets]


@app.post("/api/tickets", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
async def create_ticket(payload: TicketCreate, db: Session = Depends(get_db)):
    customer = (
        db.query(Customer).filter(Customer.email == payload.customer_email).first()
    )
    if not customer:
        customer = Customer(
            name=payload.customer_name.strip(),
            email=payload.customer_email,
            company=payload.company.strip() or "Independent",
        )
        db.add(customer)
        db.flush()

    resolved_category = payload.category or infer_category(
        payload.product_name, payload.subject
    )
    resolved_description = (payload.description or payload.message or payload.subject).strip()

    prior_customer_tickets = (
        db.query(Ticket).filter(Ticket.customer_id == customer.id).count()
    )
    prior_category_tickets = (
        db.query(Ticket).filter(Ticket.category == resolved_category).count()
    )
    is_recurring = prior_customer_tickets > 0 or prior_category_tickets > 0

    ticket = Ticket(
        customer_id=customer.id,
        subject=payload.subject.strip(),
        description=resolved_description,
        product_name=payload.product_name.strip(),
        product_version=payload.product_version.strip(),
        category=resolved_category,
        priority=payload.priority,
        status="open",
        assigned_agent=payload.assigned_agent.strip() or "Aarav Mehta",
        is_recurring=is_recurring,
    )
    db.add(ticket)
    db.flush()

    first_msg = TicketMessage(
        ticket_id=ticket.id,
        sender="customer",
        content=payload.message.strip() if payload.message else resolved_description,
    )
    db.add(first_msg)
    db.commit()

    if memory_service.is_configured:
        await memory_service.retain_customer_interaction(
            customer_id=customer.id,
            customer_name=customer.name,
            ticket_id=ticket.id,
            sender="customer",
            subject=ticket.subject,
            content=first_msg.content,
        )

    return _serialize_ticket(db, _get_ticket_or_404(db, ticket.id))


@app.get("/api/tickets/{ticket_id}", response_model=TicketOut)
def get_ticket(ticket_id: int, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)
    return _serialize_ticket(db, ticket)


@app.patch("/api/tickets/{ticket_id}", response_model=TicketOut)
def update_ticket(ticket_id: int, payload: TicketUpdate, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)

    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid update fields were provided.",
        )

    for field_name, field_value in update_data.items():
        setattr(ticket, field_name, field_value)

    ticket.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _serialize_ticket(db, _get_ticket_or_404(db, ticket_id))


@app.patch("/api/tickets/{ticket_id}/status", response_model=TicketOut)
def update_ticket_status(
    ticket_id: int, payload: StatusUpdate, db: Session = Depends(get_db)
):
    ticket = _get_ticket_or_404(db, ticket_id)
    ticket.status = payload.status
    ticket.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _serialize_ticket(db, _get_ticket_or_404(db, ticket_id))


@app.post("/api/tickets/{ticket_id}/messages", response_model=TicketOut)
async def add_message(ticket_id: int, payload: MessageCreate, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)

    msg = TicketMessage(
        ticket_id=ticket.id,
        sender=payload.sender,
        content=payload.content.strip(),
    )
    db.add(msg)

    if payload.sender == "agent" and ticket.status == "open":
        ticket.status = "in_progress"
    ticket.updated_at = datetime.now(timezone.utc)

    db.commit()

    if memory_service.is_configured:
        await memory_service.retain_customer_interaction(
            customer_id=ticket.customer_id,
            customer_name=ticket.customer.name,
            ticket_id=ticket.id,
            sender=payload.sender,
            subject=ticket.subject,
            content=msg.content,
        )

    return _serialize_ticket(db, _get_ticket_or_404(db, ticket_id))


# ---------------------------------------------------------------------------
# Resolution Feedback (SQLite + Real Hindsight Retain)
# ---------------------------------------------------------------------------
@app.post("/api/tickets/{ticket_id}/feedback", response_model=FeedbackOut, status_code=201)
async def record_feedback(
    ticket_id: int, payload: FeedbackCreate, db: Session = Depends(get_db)
):
    ticket = _get_ticket_or_404(db, ticket_id)

    normalized_feedback_outcome = (
        "successful" if payload.outcome in ("successful", "worked") else "unsuccessful"
    )
    solution_text = (
        (payload.solution_tried or payload.notes or f"Resolution for {ticket.subject}").strip()
    )

    fb = ResolutionFeedback(
        ticket_id=ticket.id,
        outcome=normalized_feedback_outcome,
        solution_tried=solution_text,
        notes=payload.notes.strip(),
        submitted_by=payload.submitted_by.strip() or ticket.assigned_agent,
    )
    db.add(fb)

    retain_res = await memory_service.retain_ticket_outcome(
        customer_id=ticket.customer_id,
        customer_name=ticket.customer.name,
        ticket_id=ticket.id,
        category=ticket.category,
        subject=ticket.subject,
        product_name=ticket.product_name,
        product_version=ticket.product_version,
        solution_tried=solution_text,
        outcome=normalized_feedback_outcome,
        notes=payload.notes.strip() or None,
    )

    if normalized_feedback_outcome == "successful" and ticket.status != "resolved":
        ticket.status = "resolved"
    ticket.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(fb)

    mem_status = (
        "retained"
        if retain_res.success
        else "unavailable"
        if not memory_service.is_configured
        else "failed"
    )

    return FeedbackOut(
        id=f"fb-{fb.id}",
        outcome=fb.outcome,
        notes=fb.notes,
        submitted_by=fb.submitted_by,
        created_at=fb.created_at,
        memory_retained=retain_res.success,
        memory_status=mem_status,
        memory_banks_updated=retain_res.banks_updated,
        memory_error=retain_res.error,
    )


# ---------------------------------------------------------------------------
# AI Suggestion & Assistant Endpoints (Recall -> Reflect -> LLM Reasoning)
# ---------------------------------------------------------------------------
@app.post("/api/tickets/{ticket_id}/ai-suggest", response_model=AISuggestionOut)
async def suggest_resolution(ticket_id: int, db: Session = Depends(get_db)):
    ticket = _get_ticket_or_404(db, ticket_id)

    latest_customer_text = " ".join(
        m.content for m in ticket.messages if m.sender == "customer"
    )
    query_text = f"{ticket.subject} {ticket.description} {latest_customer_text}".strip()

    recall_res = await memory_service.recall_and_reflect(
        customer_id=ticket.customer_id,
        category=ticket.category,
        query_text=query_text,
        product_name=ticket.product_name,
        product_version=ticket.product_version,
        ticket_owner_map=_get_ticket_owner_map(db),
        blocked_shared_names=_get_customer_names(db),
    )

    return llm_service.generate_suggestion(
        ticket=ticket,
        recalled_memories=recall_res.memories,
        reflection_summary=recall_res.reflection_summary,
        memory_available=recall_res.memory_available,
        memory_status=recall_res.memory_status,
        memory_error=recall_res.error,
        memory_provider=memory_service.provider_name,
    )


@app.post("/api/assistant/chat", response_model=AssistantChatResponseOut)
async def assistant_chat(payload: AssistantChatRequest, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
    if not customer:
        raise HTTPException(
            status_code=404, detail=f"Customer #{payload.customer_id} not found"
        )

    latest_ticket = (
        db.query(Ticket)
        .filter(Ticket.customer_id == customer.id)
        .order_by(Ticket.updated_at.desc())
        .first()
    )
    category = latest_ticket.category if latest_ticket else "General"
    product_name = payload.product_name or (latest_ticket.product_name if latest_ticket else None)
    product_version = payload.product_version or (
        latest_ticket.product_version if latest_ticket else None
    )

    recall_res = await memory_service.recall_and_reflect(
        customer_id=customer.id,
        category=category,
        query_text=payload.message,
        product_name=product_name,
        product_version=product_version,
        ticket_owner_map=_get_ticket_owner_map(db),
        blocked_shared_names=_get_customer_names(db),
    )

    return llm_service.generate_assistant_reply(
        customer=customer,
        query=payload.message,
        recalled_memories=recall_res.memories,
        reflection_summary=recall_res.reflection_summary,
        memory_available=recall_res.memory_available,
        memory_status=recall_res.memory_status,
        memory_error=recall_res.error,
        memory_provider=memory_service.provider_name,
    )


@app.post("/api/assistant/memory", response_model=AssistantMemoryStoreOut)
async def assistant_store_memory(payload: AssistantMemoryCreate, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
    if not customer:
        raise HTTPException(
            status_code=404, detail=f"Customer #{payload.customer_id} not found"
        )

    retain_res = await memory_service.retain_ticket_outcome(
        customer_id=customer.id,
        customer_name=customer.name,
        ticket_id=None,
        category=payload.category,
        subject=f"Agent note for {customer.company}",
        product_name=payload.product_name,
        product_version=payload.product_version,
        solution_tried=payload.solution_tried,
        outcome=payload.outcome,
    )

    return AssistantMemoryStoreOut(
        retained=retain_res.success,
        bank_id=customer_bank_id(customer.id),
        error=retain_res.error,
    )


@app.get("/api/insights", response_model=InsightsOut)
async def get_insights(db: Session = Depends(get_db)):
    tickets = db.query(Ticket).all()
    feedbacks = db.query(ResolutionFeedback).order_by(ResolutionFeedback.created_at.desc()).all()

    hindsight_ok, hindsight_memories, hindsight_err = await memory_service.list_recent_memories(
        limit=12, blocked_shared_names=_get_customer_names(db)
    )

    categories = sorted({t.category for t in tickets})
    patterns: list[RecurringPatternOut] = []

    for cat in categories:
        cat_tickets = [t for t in tickets if t.category == cat]
        cat_ticket_ids = {t.id for t in cat_tickets}
        cat_fbs = [fb for fb in feedbacks if fb.ticket_id in cat_ticket_ids]
        worked = [fb for fb in cat_fbs if fb.outcome == "successful"]
        failed = [fb for fb in cat_fbs if fb.outcome == "unsuccessful"]

        patterns.append(
            RecurringPatternOut(
                category=cat,
                ticket_count=len(cat_tickets),
                open_count=sum(1 for t in cat_tickets if t.status != "resolved"),
                worked_solutions=len(worked),
                failed_attempts=len(failed),
                top_resolution=worked[0].solution_tried
                if worked
                else "No verified resolution recorded yet.",
            )
        )

    patterns.sort(key=lambda p: p.ticket_count, reverse=True)

    return InsightsOut(
        total_tickets=len(tickets),
        resolved_tickets=sum(1 for t in tickets if t.status == "resolved"),
        hindsight_available=hindsight_ok,
        hindsight_error=hindsight_err,
        total_memories=len(hindsight_memories),
        worked_count=sum(1 for m in hindsight_memories if m.outcome == "worked"),
        failed_count=sum(1 for m in hindsight_memories if m.outcome == "failed"),
        recurring_patterns=patterns,
        recent_memories=hindsight_memories,
    )
