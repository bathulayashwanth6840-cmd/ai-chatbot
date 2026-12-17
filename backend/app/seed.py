from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from .models import Customer, ResolutionFeedback, Ticket, TicketMessage


def seed_database_if_empty(db: Session) -> None:
    """Populate SQLite with starter relational tickets & customers (no fake Hindsight records)."""
    if db.query(Customer).count() > 0:
        return

    now = datetime.now(timezone.utc)

    elena = Customer(
        name="Elena Rostova",
        email="elena@northstar.io",
        company="Northstar Labs",
        plan="Enterprise",
        csat_score=4.9,
        created_at=now - timedelta(days=90),
    )
    marcus = Customer(
        name="Marcus Vance",
        email="marcus@finpulse.co",
        company="FinPulse",
        plan="Growth",
        csat_score=4.7,
        created_at=now - timedelta(days=65),
    )
    priya = Customer(
        name="Priya Nair",
        email="priya@cloudcart.dev",
        company="CloudCart",
        plan="Pro",
        csat_score=4.8,
        created_at=now - timedelta(days=40),
    )
    daniel = Customer(
        name="Daniel Park",
        email="dpark@veloce.ai",
        company="Veloce AI",
        plan="Enterprise",
        csat_score=4.6,
        created_at=now - timedelta(days=120),
    )
    sofia = Customer(
        name="Sofia Alvarez",
        email="sofia@meridianhealth.org",
        company="Meridian Health",
        plan="Enterprise",
        csat_score=5.0,
        created_at=now - timedelta(days=28),
    )
    db.add_all([elena, marcus, priya, daniel, sofia])
    db.flush()

    t1 = Ticket(
        customer_id=elena.id,
        subject="Okta SAML SSO infinite redirect loop on login",
        description="Production users on app.northstar.io were caught in an infinite redirect loop between Okta IdP and our callback endpoint after adding a custom domain.",
        product_name="SupportIQ Auth Gateway",
        product_version="v4.7.9",
        category="Authentication & SSO",
        status="resolved",
        priority="high",
        assigned_agent="Maya Lin",
        is_recurring=False,
        created_at=now - timedelta(days=14),
        updated_at=now - timedelta(days=14),
    )
    t2 = Ticket(
        customer_id=elena.id,
        subject="SSO login stuck in redirect loop on staging subdomain",
        description="We provisioned staging.northstar.io this morning and enabled Okta SAML 2.0 SSO. Every login attempt bounces repeatedly between /auth/callback and Okta without establishing a session. Clearing browser cookies and testing in incognito mode did not resolve the issue.",
        product_name="SupportIQ Auth Gateway",
        product_version="v4.8.2",
        category="Authentication & SSO",
        status="open",
        priority="high",
        assigned_agent="Aarav Mehta",
        is_recurring=True,
        created_at=now - timedelta(hours=2),
        updated_at=now - timedelta(minutes=25),
    )
    t3 = Ticket(
        customer_id=marcus.id,
        subject="Webhook HMAC signature verification failing (401 Invalid Signature)",
        description="After upgrading our event ingestion service, incoming SupportIQ webhook events return HTTP 401 Invalid Signature. We confirmed the signing secret matches the dashboard, yet signature digests fail on every JSON payload containing nested arrays.",
        product_name="EventStream Webhooks",
        product_version="v3.4.0",
        category="Webhook & API",
        status="in_progress",
        priority="high",
        assigned_agent="Maya Lin",
        is_recurring=True,
        created_at=now - timedelta(hours=4),
        updated_at=now - timedelta(hours=2),
    )
    t4 = Ticket(
        customer_id=priya.id,
        subject="Duplicate prorated line item on October Pro invoice PDF",
        description="Our finance team noticed two separate $49 prorated seat charges on invoice #INV-88412 immediately after adding 3 additional support agent seats mid-cycle.",
        product_name="Billing & Metering Engine",
        product_version="v2.11.1",
        category="Billing & Invoices",
        status="open",
        priority="medium",
        assigned_agent="Noah Brooks",
        is_recurring=False,
        created_at=now - timedelta(hours=6),
        updated_at=now - timedelta(hours=6),
    )
    t5 = Ticket(
        customer_id=daniel.id,
        subject="Workspace sync stalling at 92% on large Slack channel import",
        description="Historical thread import for #enterprise-escalations stalls consistently at 92% after roughly 40,000 messages are indexed. Worker logs show a cursor timeout before the final batch commits.",
        product_name="Workspace Sync Connector",
        product_version="v5.1.0",
        category="Workspace Sync",
        status="in_progress",
        priority="high",
        assigned_agent="Aarav Mehta",
        is_recurring=True,
        created_at=now - timedelta(days=1),
        updated_at=now - timedelta(hours=8),
    )
    t6 = Ticket(
        customer_id=sofia.id,
        subject="HIPAA audit log export CSV timing out after 30 seconds",
        description="Exporting 90 days of compliance audit logs from the admin console fails with a 504 Gateway Timeout whenever row count exceeds 50,000 events.",
        product_name="Compliance & Audit Suite",
        product_version="v4.2.5",
        category="Performance",
        status="resolved",
        priority="medium",
        assigned_agent="Chloe Kim",
        is_recurring=False,
        created_at=now - timedelta(days=2),
        updated_at=now - timedelta(days=1),
    )
    db.add_all([t1, t2, t3, t4, t5, t6])
    db.flush()

    db.add_all(
        [
            TicketMessage(
                ticket_id=t1.id,
                sender="customer",
                content="Our team keeps getting bounced between /login and Okta after updating our app subdomain.",
                created_at=now - timedelta(days=14),
            ),
            TicketMessage(
                ticket_id=t1.id,
                sender="agent",
                content="Added the new subdomain ACS callback URL and switched SameSite cookie policy to None; login works now.",
                created_at=now - timedelta(days=14, hours=-2),
            ),
            TicketMessage(
                ticket_id=t2.id,
                sender="customer",
                content="Hi! We added staging.northstar.io this morning and Okta SSO is stuck in a redirect loop again. We already tried clearing browser cookies and incognito mode, which did not help.",
                created_at=now - timedelta(hours=2),
            ),
            TicketMessage(
                ticket_id=t3.id,
                sender="customer",
                content="Our FastAPI webhook endpoint keeps rejecting payloads with 401 Invalid Signature even though we pasted the exact signing secret.",
                created_at=now - timedelta(hours=4),
            ),
            TicketMessage(
                ticket_id=t3.id,
                sender="agent",
                content="Checking Hindsight records for FastAPI HMAC verification—one moment while I pull the exact middleware snippet.",
                created_at=now - timedelta(hours=2, minutes=30),
            ),
            TicketMessage(
                ticket_id=t4.id,
                sender="customer",
                content="Our finance team sees two $49 charges on this month's invoice PDF right after upgrading 3 seats.",
                created_at=now - timedelta(hours=6),
            ),
            TicketMessage(
                ticket_id=t5.id,
                sender="customer",
                content="Our workspace sync worker hangs at 92% whenever a channel has more than 40k archived threads.",
                created_at=now - timedelta(days=1),
            ),
            TicketMessage(
                ticket_id=t6.id,
                sender="customer",
                content="90-day audit log CSV exports are hitting a 504 gateway timeout.",
                created_at=now - timedelta(days=2),
            ),
            TicketMessage(
                ticket_id=t6.id,
                sender="agent",
                content="Switched your organization to async background export with signed download link—completed in 6 seconds.",
                created_at=now - timedelta(days=1),
            ),
        ]
    )

    db.add_all(
        [
            ResolutionFeedback(
                ticket_id=t1.id,
                outcome="successful",
                solution_tried="Register subdomain ACS callback URL in Okta SAML settings and set SameSite=None; Secure",
                notes="Adding ACS callback URL and SameSite=None; Secure fixed login immediately.",
                submitted_by="Maya Lin",
                created_at=now - timedelta(days=14),
            ),
            ResolutionFeedback(
                ticket_id=t6.id,
                outcome="successful",
                solution_tried="Route >30 day audit exports through async S3 worker with presigned link",
                notes="Async S3 background export resolved the 504 timeout completely.",
                submitted_by="Chloe Kim",
                created_at=now - timedelta(days=1),
            ),
        ]
    )

    db.commit()
