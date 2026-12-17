from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, field_validator


TicketStatus = Literal["open", "in_progress", "resolved"]
TicketPriority = Literal["low", "medium", "high", "urgent"]
MessageSender = Literal["customer", "agent", "ai"]
FeedbackOutcome = Literal["successful", "unsuccessful", "worked", "failed", "observation"]
MemoryRetrievalStatus = Literal[
    "memory_retrieved", "no_relevant_memory", "memory_unavailable"
]


class CustomerCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=180)
    company: str = Field(default="Independent", max_length=120)
    plan: str = Field(default="Pro", max_length=60)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return cleaned


class CustomerOut(BaseModel):
    id: int
    name: str
    email: str
    company: str
    plan: str
    csat_score: float = 4.8
    total_tickets: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class MessageCreate(BaseModel):
    sender: MessageSender = "agent"
    content: str = Field(..., min_length=1, max_length=5000)


class MessageOut(BaseModel):
    id: int
    ticket_id: int
    sender: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class FeedbackCreate(BaseModel):
    outcome: FeedbackOutcome
    solution_tried: str | None = Field(default=None, max_length=2000)
    notes: str = Field(default="", max_length=3000)
    submitted_by: str = Field(default="Support Agent", max_length=120)


class FeedbackOut(BaseModel):
    id: str
    outcome: str
    notes: str
    submitted_by: str
    created_at: datetime
    memory_retained: bool = False
    memory_status: Literal["retained", "unavailable", "failed"] = "unavailable"
    memory_banks_updated: list[str] = []
    memory_error: str | None = None


class TicketCreate(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=120)
    customer_email: str = Field(..., min_length=3, max_length=180)
    company: str = Field(default="Independent", max_length=120)
    subject: str = Field(..., min_length=2, max_length=240)
    description: str = Field(default="", max_length=5000)
    product_name: str = Field(default="SupportIQ Auth Gateway", max_length=120)
    product_version: str = Field(default="v4.8.2", max_length=60)
    category: str | None = Field(default=None, max_length=80)
    priority: TicketPriority = "medium"
    assigned_agent: str = Field(default="Aarav Mehta", max_length=120)
    message: str | None = Field(default=None, max_length=5000)

    @field_validator("customer_email")
    @classmethod
    def validate_customer_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please provide a valid customer email address.")
        return cleaned


class TicketUpdate(BaseModel):
    status: TicketStatus | None = None
    priority: TicketPriority | None = None
    assigned_agent: str | None = Field(default=None, min_length=1, max_length=120)
    subject: str | None = Field(default=None, min_length=2, max_length=240)
    description: str | None = Field(default=None, max_length=5000)
    product_name: str | None = Field(default=None, max_length=120)
    product_version: str | None = Field(default=None, max_length=60)


class StatusUpdate(BaseModel):
    status: TicketStatus


class TicketOut(BaseModel):
    id: int
    customer_id: int
    customer: CustomerOut
    subject: str
    description: str
    product_name: str
    product_version: str
    category: str
    status: str
    priority: str
    assigned_agent: str
    is_recurring: bool
    created_at: datetime
    updated_at: datetime
    messages: list[MessageOut] = []
    feedback_history: list[FeedbackOut] = []

    model_config = {"from_attributes": True}


class MemoryItemOut(BaseModel):
    id: str
    bank_id: str
    scope: Literal["customer", "organization", "product"]
    customer_id: int | None = None
    ticket_id: int | None = None
    category: str
    summary: str
    solution_tried: str
    outcome: Literal["worked", "failed", "observation"]
    source: Literal["hindsight"]
    relevance_score: float = 1.0
    tags: list[str] = []
    created_at: datetime


class AISuggestionOut(BaseModel):
    ticket_id: int
    suggested_reply: str
    root_cause_hypothesis: str
    recommended_steps: list[str]
    avoid_steps: list[str]
    confidence: float
    recalled_memories: list[MemoryItemOut]
    reflection_summary: str
    memory_available: bool
    memory_status: MemoryRetrievalStatus
    memory_error: str | None = None
    llm_connected: bool = False
    llm_error: str | None = None
    llm_provider: str
    memory_provider: str


class AssistantChatRequest(BaseModel):
    customer_id: int
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: str | None = None
    product_name: str | None = None
    product_version: str | None = None


class AssistantChatResponseOut(BaseModel):
    reply: str
    memory_available: bool
    memory_status: Literal["memory_retrieved", "no_memory_found", "new_info_stored", "memory_unavailable"]
    memory_error: str | None = None
    customer_memory_count: int = 0
    shared_memory_count: int = 0
    retrieved_facts: list[str] = []
    matched_memories: list[MemoryItemOut] = []
    reflection_summary: str = ""
    recommended_steps: list[str] = []
    avoid_steps: list[str] = []
    llm_connected: bool = False
    llm_error: str | None = None
    llm_provider: str
    memory_provider: str


class CustomerMemoryContextOut(BaseModel):
    customer_id: int
    hindsight_available: bool
    hindsight_error: str | None = None
    customer_memories: list[MemoryItemOut] = []
    shared_memories: list[MemoryItemOut] = []


class AssistantMemoryCreate(BaseModel):
    customer_id: int
    category: str = "General"
    solution_tried: str = Field(..., min_length=2, max_length=2000)
    outcome: Literal["worked", "failed"] = "worked"
    product_name: str | None = None
    product_version: str | None = None


class AssistantMemoryStoreOut(BaseModel):
    retained: bool
    bank_id: str
    error: str | None = None


class RecurringPatternOut(BaseModel):
    category: str
    ticket_count: int
    open_count: int
    worked_solutions: int
    failed_attempts: int
    top_resolution: str


class InsightsOut(BaseModel):
    total_tickets: int
    resolved_tickets: int
    hindsight_available: bool
    hindsight_error: str | None = None
    total_memories: int
    worked_count: int
    failed_count: int
    recurring_patterns: list[RecurringPatternOut]
    recent_memories: list[MemoryItemOut]


class SystemStatusOut(BaseModel):
    groq_connected: bool
    groq_configured: bool
    groq_error: str | None = None
    hindsight_connected: bool
    hindsight_configured: bool
    hindsight_base_url_configured: bool
    hindsight_error: str | None = None
    database_connected: bool
    database_error: str | None = None
    groq_model: str
    memory_mode: Literal["hindsight_live", "hindsight_disconnected"]
