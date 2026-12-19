# How I Gave SupportIQ Memory With Hindsight

If you have ever wired an LLM into a customer support tool, you know how fast the magic fades on ticket number two. The first reply looks great. Two weeks later, the same customer returns with a related issue and the model acts like a stranger—forgetting which staging workaround already failed, ignoring the flag that stabilized production, and re-suggesting generic advice the team already ruled out.

I built **SupportIQ** to test what happens when a support system actually remembers past interactions across tickets and sessions. Rather than treating every complaint as a stateless prompt, SupportIQ combines a **React + TypeScript** frontend and **FastAPI** backend with **Groq** (`openai/gpt-oss-20b`) for fast inference and **Hindsight** ([Hindsight on GitHub](https://github.com/vectorize-io/hindsight)) for persistent [agent memory](https://vectorize.io/what-is-agent-memory).

This post covers the architecture, how **Retain**, **Recall**, and **Reflect** work in my actual implementation, the real bugs I hit while grounding responses, and where sample data still remains.

## The Problem: Stateless Support Has Two Failure Modes

The first failure mode is amnesia. Picture an enterprise account hitting an infinite Okta SAML 2.0 redirect loop between `/auth/callback` and their identity provider. Support tries clearing cookies and incognito mode—nothing works—until an engineer finds a missing subdomain ACS callback URL and sets `SameSite=None; Secure`. Two weeks later, the same account adds an EU subdomain and hits the same loop. Without memory, the assistant restarts from step one.

The second failure mode is worse: sloppy context injection. Stuffing unvetted cross-customer snippets into a prompt lets an LLM invent ticket numbers, leak another tenant's history, or apply a fix meant for another stack—like suggesting Azure AD `FederationMetadata.xml` rotation on an Okta ticket.

I wanted every historical claim tied to a real `Ticket #ID`, private history strictly isolated per customer, and an honest fallback when no memory exists.

## Architecture and Stack

FastAPI sits in the middle so relational state, persistent semantic memory, and LLM formatting each stay in their own lane:

```mermaid
flowchart TD
    UI[React 19 + Vite Frontend] -->|REST JSON /api/*| API[FastAPI Backend + SQLAlchemy]
    API -->|CRUD & Ownership Map| DB[(SQLite / PostgreSQL)]
    API -->|aretain / arecall / areflect| HS[Hindsight Cloud: supportiq bank]
    API -->|Grounded Prompt| GROQ[Groq API: openai/gpt-oss-20b]
    HS -->|Verified Memories + Reflection| API
    GROQ -->|JSON Suggestions / Markdown Reply| UI
```

- **Frontend (`frontend/`)**: React `19.3.1`, TypeScript, Vite `8.4.3`, Tailwind CSS `v4.3.5`, Lucide React icons, Recharts, and `react-markdown` (`remark-gfm`). Main views cover `OverviewPage`, `SupportTicketsPage` (`TicketDetailView`), `CustomersPage`, `AIAssistantPage` (`ContextPanel`), `MemoryCenterPage`, `KnowledgeInsightsPage`, `AnalyticsPage`, and `SettingsPage`, plus a `localStorage`-persisted Dark/Light Mode toggle (`supportiq_theme_v1`) in `TopNav.tsx`. Deployed on Vercel with `VITE_API_BASE_URL`.
- **Backend (`backend/`)**: FastAPI + SQLAlchemy `2.0.36` + Pydantic. Models in `backend/app/models.py` are `Customer`, `Ticket`, `TicketMessage`, and `ResolutionFeedback`. Uses SQLite locally (`supportiq.db`) and supports PostgreSQL in production via `DATABASE_URL` (normalized to `postgresql+psycopg://` in `config.py`).
- **LLM (`backend/app/services/llm_service.py`)**: Official `groq` Python SDK defaulting to `openai/gpt-oss-20b`. `POST /api/tickets/{ticket_id}/ai-suggest` requests JSON output (`root_cause_hypothesis`, `recommended_steps`, `avoid_steps`, `suggested_reply`, `confidence`). `POST /api/assistant/chat` returns Markdown split into `### Retrieved Hindsight Facts` and `### AI-Generated Recommendations`.
- **Memory (`backend/app/services/memory_service.py`)**: Official `hindsight-client` async SDK (`aget_version`, `aget_bank_config`, `aretain`, `arecall`, `areflect`, `alist_memories`) targeting the `supportiq` bank documented in the [Hindsight docs](https://hindsight.vectorize.io/).

![SupportIQ overview dashboard showing live ticket KPIs, sample trend charts, and Engine Health all Connected](dash.jpg)
*SupportIQ Enterprise Support Overview combining live SQLite ticket counts and Engine Health with clearly labelled sample trend charts.*

For health reporting, `GET /api/health` runs a lightweight database probe for hosting readiness, while `GET /api/status` checks the database, Groq (`models.list()`), and Hindsight (`aget_version()` + `aget_bank_config()`) live—showing `Disconnected` whenever a real check fails.

## How Hindsight Retain, Recall, and Reflect Work

Because my Hindsight Cloud key is scoped to a single bank (`supportiq`), I isolated memories logically with tags and metadata enforced via `tags_match="all_strict"`.

### 1. Retain

`aretain()` fires at two points in `backend/app/main.py`:

- **Ticket creation and messages (`POST /api/tickets`, `POST /api/tickets/{ticket_id}/messages`)**: `retain_customer_interaction()` stores raw turns strictly under `scope:customer:{customer_id}`, `scope:private`, `interaction`, and `ticket:{id}`.
- **Resolution feedback (`POST /api/tickets/{ticket_id}/feedback`)**: `retain_ticket_outcome()` writes across three scopes:
  1. `scope:customer:{customer_id}` (`scope:private`): full ticket context, outcome (`worked` or `failed`), and notes.
  2. `scope:organization`: anonymized troubleshooting patterns with names, `customer_id`, and emails scrubbed first.
  3. `scope:product` (`product:{slug}`, `version:{slug}`): anonymized product- and version-specific guidance.

The endpoint returns `memory_retained`, `memory_status`, and `memory_banks_updated` directly from the API result, never reporting success unless Hindsight confirms it.

![SupportIQ Hindsight Memory Center showing the Retain, Recall, and Reflect pipeline and Sample Operation Telemetry](memory.jpg)
*Hindsight Memory Center illustrating the Retain -> Recall -> Reflect pipeline alongside clearly labelled sample operation telemetry and sample records.*

### 2. Recall

Before generating a suggestion or chat reply, `recall_and_reflect()` executes up to three strict `arecall()` queries: customer-private (`scope:customer:{customer_id}`), organizational (`scope:organization`), and product-scoped (`scope:product`, `product:{prod_slug}`). Python then applies defense in depth:

- Cross-checks every `scope="customer"` memory's `ticket_id` against SQLite/PostgreSQL ownership (`Ticket.id -> Ticket.customer_id`).
- Strips `| Involving: ...` clauses and drops shared units containing known customer names or `"was involved in"` text.
- Filters unrelated shared hits with zero domain-token overlap (`_has_relevant_overlap()`) and blocks mutually exclusive identity-provider fixes (`_has_provider_mismatch()`).
- Collapses paraphrased duplicates via `_deduplicate_memories()`.

### 3. Reflect

When candidate memories remain, `recall_and_reflect()` calls `areflect()` with `tags_match="all_strict"`, scoped to `[cust_tag]` whenever customer-private memories exist (otherwise `["scope:organization"]`). Hindsight synthesizes what worked and what failed, cites `Ticket #ID`s, avoids inventing dates or tickets, and warns about mismatched identity providers before Groq formats the final answer.

In the UI, `TicketDetailView.tsx` lists each item inside **Recalled Hindsight Sources** with clickable `Ticket #ID` badges, scope tags, and outcome badges. `AIAssistantPage.tsx` and `ContextPanel.tsx` mirror that split using `GET /api/customers/{customer_id}/memory-context`.

![SupportIQ AI Assistant showing Elena Rostova session and live Memory Context Panel with Tickets #1 and #2](ai%20assi.jpg)
*SupportIQ AI Assistant scoped to Elena Rostova (Northstar Labs), showing the live Hindsight Memory Context Panel with previous complaints (#2 Open and #1 Resolved).*

## Code Walkthrough

**1. Anonymizing shared memory (`backend/app/services/memory_service.py`)**

```python
def _anonymize_for_shared(text: str, customer_name: str, customer_id: int) -> str:
    """Remove customer-identifying name/ID/email references before storing shared knowledge."""
    cleaned = text
    if customer_name and customer_name.strip():
        cleaned = re.sub(re.escape(customer_name.strip()), "the customer", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(rf"\bcustomer_id\s*=\s*{customer_id}\b", "customer_id=redacted", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[redacted-email]", cleaned)
    return cleaned
```

Even if an engineer mentions a customer's name inside free-text notes, shared scopes never retain personal names, IDs, or email addresses.

**2. Verifying recalled ticket ownership (`backend/app/services/memory_service.py`)**

```python
if (
    ticket_owner_map is not None
    and parsed_ticket_id is not None
    and parsed_ticket_id in ticket_owner_map
    and ticket_owner_map[parsed_ticket_id] != customer_id
):
    continue
```

Even after strict tag filtering, the relational database remains the authority on which customer owns each `ticket_id`.

**3. Retaining outcomes on feedback (`backend/app/main.py`)**

```python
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
```

One route commits `ResolutionFeedback` in SQLAlchemy and triggers Hindsight Retain explicitly.

**4. Non-blocking Engine Health checks (`backend/app/main.py`)**

```python
(groq_ok, groq_err), (hindsight_ok, hindsight_err) = await asyncio.gather(
    asyncio.to_thread(llm_service.check_connection),
    memory_service.check_connection(),
)
```

Offloading the synchronous Groq SDK call via `asyncio.to_thread()` lets both probes run concurrently without blocking Uvicorn's event loop.

## Before and After: Elena's Okta Redirect Loop

Using the starter records in `backend/app/seed.py` alongside the implemented endpoints, **Elena Rostova** (`customer_id=1`, `Northstar Labs`) resolved **Ticket #1** (`SupportIQ Auth Gateway v4.7.9`) by registering a subdomain ACS callback URL in Okta and setting `SameSite=None; Secure`. In **Ticket #2** (`staging.northstar.io`, Okta SAML 2.0), clearing cookies and incognito mode failed. Now imagine a follow-up EU production Okta redirect loop ticket flowing through `POST /api/tickets/{ticket_id}/ai-suggest` or `POST /api/assistant/chat`:

- **Before (stateless assistant)**: Sees only the new ticket. It has no knowledge of Ticket #1 or the failed cookie-clearing attempt, so it re-suggests generic checks or guesses at certificate steps for another provider.
- **After (SupportIQ + Hindsight)**: `arecall()` retrieves **Ticket #1** (`worked`) and surfaces failed attempts. `areflect()` separates proven fixes from dead ends, and Groq outputs **Retrieved Hindsight Facts** (citing `Ticket #1 · Customer #1`) separately from **AI-Generated Recommendations** targeting the EU subdomain ACS URL and `SameSite=None; Secure`, warning away from Azure AD steps.

When a brand-new customer asks an unrelated question with zero history, prompt rules instruct Groq to state explicitly that no customer-specific Hindsight history was found rather than fabricating tickets or dates.

![SupportIQ Support Tickets table showing six tickets, priority/status filters, search, and Repeat issue badges](s1.jpg)
*SupportIQ Support Tickets view with searchable, filterable ticket rows, status/priority badges, and Repeat indicators for recurring issues.*

## Engineering Challenges and Lessons Learned

1. **Paraphrased duplicate extractions**: Writing one outcome across three scopes caused Hindsight to extract multiple paraphrased units per event. `_deduplicate_memories()` collapses them without deleting stored records by ranking `customer > product > organization`, `worked/failed > observation`, and richer `solution_tried` metadata before merging high-overlap paraphrases (token Jaccard `>= 0.35` or containment `>= 0.65` on the same ticket).
2. **Legacy shared-scope PII**: Before write-time scrubbing, agent notes naming a customer produced standalone `"<Name> was involved in..."` units inside `scope:organization`. Pairing `_anonymize_for_shared()` with read-time `_contains_blocked_customer_pii()` closed that leak.
3. **Cross-provider false matches**: Semantic search on `"SAML"` pulled Azure AD notes into Okta tickets. `_has_provider_mismatch()` plus explicit provider-boundary prompt rules stopped cross-IdP assumptions from being framed as verified root causes.
4. **Blocking health checks and blank timeouts**: Running synchronous `groq.models.list()` inside an `async def` route stalled concurrent Hindsight `aiohttp` calls during React `StrictMode` double-mounts, producing empty `TimeoutError` logs. `asyncio.to_thread()`, `asyncio.gather()`, `_format_exc()`, and a one-shot `aclose()` reset fixed it.
5. **Live vs. sample boundaries**: Ticket CRUD, feedback retention, Engine Health (`/api/status`), Assistant context (`/api/customers/{id}/memory-context`), Groq inference, and Retain/Recall/Reflect are live. However, `USE_REAL_HINDSIGHT_API` in `frontend/src/services/memoryApi.ts` is still `false`, so Memory Center operation feeds, preference highlights, and product memory cards display labelled sample data alongside live SQLite tickets and `/api/insights` org memories. Trend charts in `OverviewPage` and `AnalyticsPage` also combine live counts with sample series (`demoData.ts`, `analyticsData.ts`). User authentication is not built yet (`SettingsPage.tsx` handles workspace profile settings), and local SQLite resets on ephemeral container restarts unless `DATABASE_URL` points to PostgreSQL—though Hindsight Cloud keeps retained memories independently.

## Conclusion

Giving an AI support tool persistent memory shifts the hard engineering problem from prompt phrasing to **scope isolation, ownership verification, deduplication, and provider boundaries**. By combining **Hindsight** (`aretain`, `arecall`, `areflect`) with relational checks in FastAPI and grounded Groq outputs, SupportIQ stops treating returning customers like strangers—and refuses to invent history when it has none. Explore the [Hindsight GitHub repository](https://github.com/vectorize-io/hindsight), the [Hindsight documentation](https://hindsight.vectorize.io/), and Vectorize's guide on [agent memory](https://vectorize.io/what-is-agent-memory) to see how the underlying memory layer works.
