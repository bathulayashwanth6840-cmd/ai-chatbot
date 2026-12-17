from __future__ import annotations

import asyncio
import inspect
import logging
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Literal

from ..config import settings
from ..schemas import MemoryItemOut

logger = logging.getLogger(__name__)


def customer_bank_id(customer_id: int) -> str:
    return f"{settings.hindsight_bank_id}:customer:{customer_id}"


def customer_scope_tag(customer_id: int) -> str:
    return f"scope:customer:{customer_id}"


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug or "general"


def _extract_outcome(
    tags: list[str] | None,
    metadata: dict[str, Any] | None,
    text: str,
) -> Literal["worked", "failed", "observation"]:
    tag_set = {t.lower() for t in (tags or [])}
    meta_outcome = str((metadata or {}).get("outcome", "")).lower()

    if "outcome:worked" in tag_set or meta_outcome in {"worked", "successful"}:
        return "worked"
    if "outcome:failed" in tag_set or meta_outcome in {"failed", "unsuccessful"}:
        return "failed"

    lowered = text.lower()
    if (
        "[worked]" in lowered
        or "outcome: worked" in lowered
        or "successful" in lowered
    ):
        return "worked"
    if (
        "[failed]" in lowered
        or "outcome: failed" in lowered
        or "unsuccessful" in lowered
        or "failed to resolve" in lowered
        or "did not resolve" in lowered
        or "did not help" in lowered
        or "did not work" in lowered
    ):
        return "failed"
    return "observation"


def _extract_ticket_id(
    tags: list[str] | None,
    metadata: dict[str, Any] | None,
    text: str,
) -> int | None:
    meta_tid = (metadata or {}).get("ticket_id")
    if meta_tid is not None and str(meta_tid).isdigit():
        return int(str(meta_tid))

    for tag in tags or []:
        if tag.startswith("ticket:") and tag.split(":", 1)[1].isdigit():
            return int(tag.split(":", 1)[1])

    match = re.search(r"ticket(?:\s+id)?\s*[:#]\s*#?(\d+)", text, re.IGNORECASE)
    if match:
        return int(match.group(1))
    return None


def _extract_score(scores: Any) -> float:
    if scores is None:
        return 1.0
    for key in ("final", "combined", "reranker", "semantic", "score", "similarity"):
        val = scores.get(key) if isinstance(scores, dict) else getattr(scores, key, None)
        if isinstance(val, (int, float)):
            return round(float(val), 3)
    if isinstance(scores, (int, float)):
        return round(float(scores), 3)
    return 1.0


def _anonymize_for_shared(text: str, customer_name: str, customer_id: int) -> str:
    """Remove customer-identifying name/ID/email references before storing shared knowledge."""
    cleaned = text
    if customer_name and customer_name.strip():
        cleaned = re.sub(re.escape(customer_name.strip()), "the customer", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(rf"\bcustomer_id\s*=\s*{customer_id}\b", "customer_id=redacted", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[redacted-email]", cleaned)
    return cleaned


def _strip_shared_involving(text: str) -> str:
    """Strip Hindsight entity 'Involving: ...' clauses from shared org/product summaries."""
    return re.sub(r"\s*\|\s*Involving:\s*[^|]+", "", text, flags=re.IGNORECASE).strip()


def _contains_blocked_customer_pii(
    text: str, blocked_names: list[str] | None
) -> bool:
    """Reject legacy shared org/product records containing customer names or involvement lines."""
    lowered = text.lower()
    if "was involved in" in lowered:
        return True
    for name in blocked_names or []:
        cleaned = name.strip().lower()
        if len(cleaned) >= 3 and cleaned in lowered:
            return True
    return False


_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "into", "when", "where",
    "what", "which", "have", "has", "had", "was", "were", "are", "been", "being",
    "about", "does", "did", "not", "our", "your", "customer", "issue", "ticket",
    "support", "supportiq", "error", "errors", "problem", "fixed", "resolved",
    "resolution", "involving", "experiencing", "experienced", "reported", "using",
    "check", "previous", "history", "existing", "recommend", "steps", "again",
}


def _domain_tokens(text: str) -> set[str]:
    tokens = set(re.findall(r"[a-z0-9]{3,}", text.lower()))
    return {t for t in tokens if t not in _STOPWORDS and not t.isdigit()}


def _canonical_norm(text: str) -> str:
    cleaned = re.sub(r"\|\s*(?:when|where|involving|fix for|to resolve)\s*:[^|]+", "", text, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bon\s+\d{4}-\d{2}-\d{2}\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\b(?:ticket\s*#?\d+|customer_id\s*=\s*\d+)\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[^a-z0-9]+", " ", cleaned.lower()).strip()
    return cleaned


def _has_provider_mismatch(query_text: str, memory_text: str) -> bool:
    """Prevent mutually exclusive IdP fixes (e.g. Azure AD vs Okta) from cross-contaminating."""
    q = query_text.lower()
    m = memory_text.lower()
    q_okta = "okta" in q
    q_azure = "azure ad" in q or "entra" in q or "federationmetadata.xml" in q
    m_okta = "okta" in m
    m_azure = "azure ad" in m or "entra" in m or "federationmetadata.xml" in m

    if q_okta and not q_azure and m_azure and not m_okta:
        return True
    if q_azure and not q_okta and m_okta and not m_azure:
        return True
    return False


def _has_relevant_overlap(query_text: str, product_name: str | None, memory_text: str) -> bool:
    q_tokens = _domain_tokens(f"{query_text} {product_name or ''}")
    m_tokens = _domain_tokens(memory_text)
    if not q_tokens or not m_tokens:
        return False
    return len(q_tokens & m_tokens) >= 1


def _deduplicate_memories(
    items: list[MemoryItemOut], *, cross_scope: bool = True
) -> list[MemoryItemOut]:
    """
    Collapse Hindsight's duplicate paraphrases of the same ticket event while
    preserving genuinely distinct tickets, outcomes (worked vs failed), and methods.
    """
    scope_rank = {"customer": 0, "product": 1, "organization": 2}
    outcome_rank = {"worked": 0, "failed": 1, "observation": 2}

    ranked = sorted(
        items,
        key=lambda m: (
            scope_rank.get(m.scope, 3),
            outcome_rank.get(m.outcome, 3),
            0 if m.solution_tried.strip() != m.summary.strip() else 1,
            0 if any(w in m.summary.lower() for w in ("resolved", "fixed", "set ", "increased", "register")) else 1,
            -float(m.relevance_score),
            -len(m.summary),
        ),
    )

    kept: list[MemoryItemOut] = []
    for cand in ranked:
        cand_sol = _canonical_norm(cand.solution_tried)
        cand_sum = _canonical_norm(cand.summary)
        cand_tokens = _domain_tokens(f"{cand.solution_tried} {cand.summary}")
        is_rich_cand = cand.solution_tried.strip() != cand.summary.strip()

        is_dup = False
        for existing in kept:
            same_scope = existing.scope == cand.scope
            if not cross_scope and not same_scope:
                continue

            if cand_sum and cand_sum == _canonical_norm(existing.summary):
                is_dup = True
                break

            if cand.ticket_id is not None and existing.ticket_id == cand.ticket_id:
                ex_sol = _canonical_norm(existing.solution_tried)
                # Same ticket + exact same stored solution_tried across paraphrases/scopes
                if cand_sol and ex_sol and cand_sol == ex_sol:
                    is_dup = True
                    break

                ex_tokens = _domain_tokens(f"{existing.solution_tried} {existing.summary}")
                union = len(cand_tokens | ex_tokens) or 1
                overlap = len(cand_tokens & ex_tokens) / union
                containment = len(cand_tokens & ex_tokens) / (len(cand_tokens) or 1)

                # Same ticket + same outcome: collapse paraphrased units of the same resolution/symptom
                if existing.outcome == cand.outcome:
                    is_rich_ex = existing.solution_tried.strip() != existing.summary.strip()
                    if overlap >= 0.35 or containment >= 0.65 or (is_rich_ex and not is_rich_cand):
                        is_dup = True
                        break

                # Drop redundant Hindsight observation fragment already subsumed by the ticket's worked/failed fix
                if cand.outcome == "observation" and existing.outcome in {"worked", "failed"}:
                    if not is_rich_cand and (overlap >= 0.30 or containment >= 0.65):
                        is_dup = True
                        break
            else:
                # Items without ticket_id: dedupe near-identical solutions/summaries
                ex_sol = _canonical_norm(existing.solution_tried)
                if cand_sol and ex_sol and cand_sol == ex_sol and existing.outcome == cand.outcome:
                    is_dup = True
                    break
                ex_tokens = _domain_tokens(existing.summary)
                union = len(cand_tokens | ex_tokens) or 1
                if existing.outcome == cand.outcome and (len(cand_tokens & ex_tokens) / union) >= 0.65:
                    is_dup = True
                    break

        if not is_dup:
            kept.append(cand)

    return kept


def _format_exc(exc: Exception) -> str:
    msg = str(exc).strip()
    return msg if msg else type(exc).__name__


async def _call_sdk(client: Any, async_name: str, sync_name: str, **kwargs: Any) -> Any:
    """Prefer Hindsight async SDK methods in FastAPI; support sync test stubs seamlessly."""
    if hasattr(client, async_name):
        fn = getattr(client, async_name)
        res = fn(**kwargs)
        if inspect.isawaitable(res):
            return await res
        return res
    fn = getattr(client, sync_name)
    res = fn(**kwargs)
    if inspect.isawaitable(res):
        return await res
    return res


@dataclass
class RetainResult:
    success: bool
    banks_updated: list[str] = field(default_factory=list)
    error: str | None = None


@dataclass
class RecallReflectResult:
    memory_available: bool
    memory_status: Literal["memory_retrieved", "no_relevant_memory", "memory_unavailable"]
    memories: list[MemoryItemOut] = field(default_factory=list)
    reflection_summary: str = ""
    error: str | None = None


class MemoryService:
    """
    Real Hindsight integration using the official `hindsight-client` async SDK
    (`aget_version`, `aget_bank_config`, `aretain`, `arecall`, `areflect`, `alist_memories`).

    Targets the configured `HINDSIGHT_BANK_ID` (default: `supportiq`) and enforces
    strict customer privacy isolation via `tags` + `tags_match="all_strict"`.
    Zero fake/simulated fallback records are generated.
    """

    def __init__(self, client: Any | None = None, *, enabled: bool = True) -> None:
        self._client = client
        self._custom_client = client is not None or not enabled
        self._init_error: str | None = None

    def _get_client(self) -> Any | None:
        if self._custom_client:
            return self._client
        if not settings.hindsight_enabled:
            return None
        if self._client is None:
            try:
                from hindsight_client import Hindsight

                self._client = Hindsight(
                    base_url=settings.hindsight_base_url,
                    api_key=settings.hindsight_api_key or None,
                    timeout=settings.hindsight_timeout_seconds,
                )
            except Exception as exc:
                self._init_error = f"Hindsight client initialization failed: {exc}"
                logger.warning(self._init_error)
                self._client = None
        return self._client

    async def aclose(self) -> None:
        if self._client is not None and not self._custom_client:
            try:
                if hasattr(self._client, "aclose"):
                    await self._client.aclose()
            except Exception:
                pass
            self._client = None

    @property
    def bank_id(self) -> str:
        return settings.hindsight_bank_id

    @property
    def is_configured(self) -> bool:
        return self._get_client() is not None

    @property
    def provider_name(self) -> str:
        if self._get_client() is None:
            return "Hindsight (Disconnected)"
        return f"Hindsight Cloud ({self.bank_id})"

    async def check_connection(self) -> tuple[bool, str | None]:
        """Verify live Hindsight API connectivity and access to the configured bank."""
        client = self._get_client()
        if client is None:
            return (
                False,
                self._init_error
                or "HINDSIGHT_BASE_URL / HINDSIGHT_API_KEY not configured",
            )
        last_exc: Exception | None = None
        attempts = 1 if self._custom_client else 2
        for attempt in range(attempts):
            active_client = self._get_client()
            if active_client is None:
                break
            try:
                await asyncio.gather(
                    _call_sdk(active_client, "aget_version", "get_version"),
                    _call_sdk(
                        active_client,
                        "aget_bank_config",
                        "get_bank_config",
                        bank_id=self.bank_id,
                    ),
                )
                return True, None
            except Exception as exc:
                last_exc = exc
                if attempt == 0 and not self._custom_client:
                    # Reset stale aiohttp keep-alive pool once before failing the health check.
                    await self.aclose()
                    continue
        err_text = _format_exc(last_exc) if last_exc is not None else "Hindsight client unavailable"
        logger.warning("Hindsight live connection check failed: %s", err_text)
        return False, err_text

    async def retain_customer_interaction(
        self,
        *,
        customer_id: int,
        customer_name: str,
        ticket_id: int | None,
        sender: str,
        subject: str,
        content: str,
    ) -> RetainResult:
        """Retain raw customer/agent conversation turns strictly under that customer's private scope tag."""
        client = self._get_client()
        if client is None:
            return RetainResult(
                success=False,
                banks_updated=[],
                error=self._init_error or "Hindsight not configured",
            )

        cust_tag = customer_scope_tag(customer_id)
        ticket_label = f"Ticket #{ticket_id}" if ticket_id is not None else "Chat"
        payload = (
            f"Conversation Turn ({sender.upper()}) | {ticket_label}\n"
            f"Customer: {customer_name} (customer_id={customer_id})\n"
            f"Subject: {subject}\n"
            f"Message: {content}"
        )
        tags = [cust_tag, "scope:private", "interaction", f"sender:{sender}"]
        metadata: dict[str, str] = {
            "scope": "customer",
            "customer_id": str(customer_id),
            "sender": sender,
        }
        if ticket_id is not None:
            tags.append(f"ticket:{ticket_id}")
            metadata["ticket_id"] = str(ticket_id)

        try:
            resp = await _call_sdk(
                client,
                "aretain",
                "retain",
                bank_id=self.bank_id,
                content=payload,
                context=f"interaction_ticket_{ticket_id or 'chat'}",
                tags=tags,
                metadata=metadata,
            )
            if getattr(resp, "success", False):
                return RetainResult(
                    success=True,
                    banks_updated=[f"{self.bank_id} ({cust_tag})"],
                    error=None,
                )
            return RetainResult(
                success=False,
                banks_updated=[],
                error="Hindsight retain returned success=False",
            )
        except Exception as exc:
            logger.warning("Hindsight interaction retain failed: %s", exc)
            return RetainResult(success=False, banks_updated=[], error=str(exc))

    async def retain_ticket_outcome(
        self,
        *,
        customer_id: int,
        customer_name: str,
        ticket_id: int | None,
        category: str,
        subject: str,
        product_name: str | None,
        product_version: str | None,
        solution_tried: str,
        outcome: str,
        notes: str | None = None,
    ) -> RetainResult:
        """
        RETAIN: Store real interaction outcomes in Hindsight bank `supportiq` across 3 strictly isolated tag scopes:
        1. Customer-private (`scope:customer:{customer_id}`)
        2. Anonymized organizational (`scope:organization`) — zero customer PII
        3. Anonymized product/version (`scope:product`) — zero customer PII
        """
        client = self._get_client()
        if client is None:
            return RetainResult(
                success=False,
                banks_updated=[],
                error=self._init_error
                or "Hindsight is not configured (set HINDSIGHT_BASE_URL and HINDSIGHT_API_KEY).",
            )

        normalized_outcome = (
            "worked"
            if outcome in ("worked", "successful")
            else "failed"
            if outcome in ("failed", "unsuccessful")
            else "observation"
        )
        outcome_tag = f"outcome:{normalized_outcome}"
        cat_tag = f"category:{_slugify(category)}"
        prod_slug = _slugify(product_name or "general")
        ver_slug = _slugify(product_version or "all")
        cust_tag = customer_scope_tag(customer_id)
        ticket_ref = f"Ticket #{ticket_id}" if ticket_id is not None else "Chat"

        scopes_updated: list[str] = []
        errors: list[str] = []

        # 1. Customer-specific private memory
        cust_tags = [
            cust_tag,
            "scope:private",
            outcome_tag,
            cat_tag,
            f"product:{prod_slug}",
            f"version:{ver_slug}",
        ]
        cust_meta: dict[str, str] = {
            "scope": "customer",
            "customer_id": str(customer_id),
            "category": category,
            "outcome": normalized_outcome,
            "solution_tried": solution_tried,
        }
        if ticket_id is not None:
            cust_tags.append(f"ticket:{ticket_id}")
            cust_meta["ticket_id"] = str(ticket_id)

        cust_content = (
            f"Outcome: {normalized_outcome.upper()} | Source: {ticket_ref}\n"
            f"Customer: {customer_name} (customer_id={customer_id})\n"
            f"Issue: {subject}\n"
            f"Category: {category}\n"
            f"Product: {product_name or 'N/A'} {product_version or ''}\n"
            f"Resolution / Attempt: {solution_tried}\n"
            f"Notes: {notes or 'None'}"
        )
        try:
            resp = await _call_sdk(
                client,
                "aretain",
                "retain",
                bank_id=self.bank_id,
                content=cust_content,
                context=f"support_ticket_{ticket_id or 'chat'}",
                document_id=f"customer-{customer_id}-ticket-{ticket_id}-{normalized_outcome}"
                if ticket_id
                else None,
                tags=cust_tags,
                metadata=cust_meta,
            )
            if getattr(resp, "success", False):
                scopes_updated.append(f"{self.bank_id} ({cust_tag})")
            else:
                errors.append(f"{cust_tag}: Hindsight retain returned success=False")
        except Exception as exc:
            logger.warning("Hindsight retain failed for %s: %s", cust_tag, exc)
            errors.append(f"{cust_tag}: {exc}")

        # 2. Shared organizational troubleshooting memory (anonymized — no customer PII)
        anon_subject = _anonymize_for_shared(subject, customer_name, customer_id)
        anon_solution = _anonymize_for_shared(solution_tried, customer_name, customer_id)
        anon_notes = _anonymize_for_shared(notes, customer_name, customer_id) if notes else "None"

        org_tags = ["scope:organization", outcome_tag, cat_tag]
        org_meta: dict[str, str] = {
            "scope": "organization",
            "category": category,
            "outcome": normalized_outcome,
            "solution_tried": anon_solution,
        }
        if ticket_id is not None:
            org_tags.append(f"ticket:{ticket_id}")
            org_meta["ticket_id"] = str(ticket_id)

        org_content = (
            f"Outcome: {normalized_outcome.upper()} | Reference: {ticket_ref}\n"
            f"Category: {category}\n"
            f"Symptom Pattern: {anon_subject}\n"
            f"Troubleshooting Method: {anon_solution}\n"
            f"Technical Notes: {anon_notes}"
        )
        try:
            resp = await _call_sdk(
                client,
                "aretain",
                "retain",
                bank_id=self.bank_id,
                content=org_content,
                context="anonymized_organizational_troubleshooting",
                tags=org_tags,
                metadata=org_meta,
            )
            if getattr(resp, "success", False):
                scopes_updated.append(f"{self.bank_id} (scope:organization)")
            else:
                errors.append("scope:organization: Hindsight retain returned success=False")
        except Exception as exc:
            logger.warning("Hindsight retain failed for scope:organization: %s", exc)
            errors.append(f"scope:organization: {exc}")

        # 3. Product-specific knowledge (anonymized — tagged by product & version)
        if product_name:
            prod_tags = [
                "scope:product",
                outcome_tag,
                f"product:{prod_slug}",
                f"version:{ver_slug}",
            ]
            prod_meta: dict[str, str] = {
                "scope": "product",
                "product_name": product_name,
                "product_version": product_version or "",
                "category": category,
                "outcome": normalized_outcome,
                "solution_tried": anon_solution,
            }
            if ticket_id is not None:
                prod_tags.append(f"ticket:{ticket_id}")
                prod_meta["ticket_id"] = str(ticket_id)

            prod_content = (
                f"Outcome: {normalized_outcome.upper()} | Reference: {ticket_ref}\n"
                f"Product: {product_name}\n"
                f"Version: {product_version or 'unspecified'}\n"
                f"Issue: {anon_subject}\n"
                f"Troubleshooting Guidance: {anon_solution}\n"
                f"Version Notes: {anon_notes}"
            )
            try:
                resp = await _call_sdk(
                    client,
                    "aretain",
                    "retain",
                    bank_id=self.bank_id,
                    content=prod_content,
                    context=f"product_{prod_slug}_{ver_slug}",
                    tags=prod_tags,
                    metadata=prod_meta,
                )
                if getattr(resp, "success", False):
                    scopes_updated.append(f"{self.bank_id} (scope:product)")
                else:
                    errors.append("scope:product: Hindsight retain returned success=False")
            except Exception as exc:
                logger.warning("Hindsight retain failed for scope:product: %s", exc)
                errors.append(f"scope:product: {exc}")

        return RetainResult(
            success=len(scopes_updated) > 0 and len(errors) == 0,
            banks_updated=scopes_updated,
            error="; ".join(errors) if errors else None,
        )

    async def recall_and_reflect(
        self,
        *,
        customer_id: int,
        category: str,
        query_text: str,
        product_name: str | None = None,
        product_version: str | None = None,
        limit_per_scope: int = 8,
        ticket_owner_map: dict[int, int] | None = None,
        blocked_shared_names: list[str] | None = None,
    ) -> RecallReflectResult:
        """
        RECALL + REFLECT:
        1. Recalls strictly from customer's own private tag (`scope:customer:{customer_id}`) via `tags_match="all_strict"`.
           Double-checks `metadata.customer_id` so another customer's history can never slip in.
        2. Recalls from anonymized organizational tag (`scope:organization`) via `tags_match="all_strict"`.
        3. Recalls from product tag (`scope:product`, `product:<slug>`) via `tags_match="all_strict"`.
        4. Calls Hindsight `areflect()` scoped with `tags_match="all_strict"` to synthesize guidance.
        """
        client = self._get_client()
        if client is None:
            return RecallReflectResult(
                memory_available=False,
                memory_status="memory_unavailable",
                memories=[],
                reflection_summary="",
                error=self._init_error
                or "Hindsight memory is not configured. Operating without persistent memory.",
            )

        cust_tag = customer_scope_tag(customer_id)
        recalled_items: list[MemoryItemOut] = []
        seen_texts: set[str] = set()
        errors: list[str] = []
        successful_calls = 0

        def _append_results(
            results: list[Any],
            scope: Literal["customer", "organization", "product"],
            scoped_customer_id: int | None,
        ) -> None:
            for item in results[:limit_per_scope]:
                text = str(getattr(item, "text", "") or "").strip()
                if not text or text in seen_texts:
                    continue

                meta = getattr(item, "metadata", None) or {}
                tags = list(getattr(item, "tags", None) or [])
                parsed_ticket_id = _extract_ticket_id(tags, meta, text)
                score = _extract_score(getattr(item, "scores", None))

                # Strict customer ownership & ticket-id verification
                if scope == "customer":
                    if tags and cust_tag not in tags:
                        continue
                    meta_cid = meta.get("customer_id")
                    if meta_cid is not None and str(meta_cid) != str(customer_id):
                        continue
                    if (
                        ticket_owner_map is not None
                        and parsed_ticket_id is not None
                        and parsed_ticket_id in ticket_owner_map
                        and ticket_owner_map[parsed_ticket_id] != customer_id
                    ):
                        continue
                    if meta_cid is None and (
                        parsed_ticket_id is None
                        or ticket_owner_map is None
                        or ticket_owner_map.get(parsed_ticket_id) != customer_id
                    ):
                        if not tags or cust_tag not in tags:
                            continue
                else:
                    if meta.get("customer_id") is not None:
                        continue
                    text = _strip_shared_involving(text)
                    if _contains_blocked_customer_pii(text, blocked_shared_names):
                        continue
                    # Exclude unrelated shared patterns or conflicting IdP technologies (e.g. Azure AD vs Okta)
                    if _has_provider_mismatch(query_text, text):
                        continue
                    if not _has_relevant_overlap(query_text, product_name, text):
                        continue

                seen_texts.add(text)
                solution = str(meta.get("solution_tried") or text)
                recalled_items.append(
                    MemoryItemOut(
                        id=str(getattr(item, "id", f"{self.bank_id}-{len(recalled_items)}")),
                        bank_id=self.bank_id,
                        scope=scope,
                        customer_id=scoped_customer_id,
                        ticket_id=parsed_ticket_id,
                        category=str(meta.get("category") or category),
                        summary=text,
                        solution_tried=solution,
                        outcome=_extract_outcome(tags, meta, text),
                        source="hindsight",
                        relevance_score=score,
                        tags=tags,
                        created_at=datetime.now(timezone.utc),
                    )
                )

        # 1. Customer private recall (strictly isolated to customer_id)
        try:
            cust_recall = await _call_sdk(
                client,
                "arecall",
                "recall",
                bank_id=self.bank_id,
                query=query_text,
                tags=[cust_tag],
                tags_match="all_strict",
                max_tokens=2048,
                budget="mid",
            )
            successful_calls += 1
            _append_results(
                list(getattr(cust_recall, "results", []) or []),
                "customer",
                customer_id,
            )
        except Exception as exc:
            logger.info("Hindsight recall failed for %s: %s", cust_tag, exc)
            errors.append(f"{cust_tag}: {exc}")

        # 2. Shared organizational recall (anonymized only)
        try:
            org_recall = await _call_sdk(
                client,
                "arecall",
                "recall",
                bank_id=self.bank_id,
                query=query_text,
                tags=["scope:organization"],
                tags_match="all_strict",
                max_tokens=2048,
                budget="mid",
            )
            successful_calls += 1
            _append_results(
                list(getattr(org_recall, "results", []) or []),
                "organization",
                None,
            )
        except Exception as exc:
            logger.info("Hindsight recall failed for scope:organization: %s", exc)
            errors.append(f"scope:organization: {exc}")

        # 3. Product-specific recall (anonymized only)
        if product_name:
            prod_slug = _slugify(product_name)
            try:
                prod_recall = await _call_sdk(
                    client,
                    "arecall",
                    "recall",
                    bank_id=self.bank_id,
                    query=f"{product_name} {product_version or ''} {query_text}".strip(),
                    tags=["scope:product", f"product:{prod_slug}"],
                    tags_match="all_strict",
                    max_tokens=1536,
                    budget="low",
                )
                successful_calls += 1
                _append_results(
                    list(getattr(prod_recall, "results", []) or []),
                    "product",
                    None,
                )
            except Exception as exc:
                logger.info("Hindsight recall failed for product:%s: %s", prod_slug, exc)
                errors.append(f"scope:product: {exc}")

        if successful_calls == 0 and errors:
            return RecallReflectResult(
                memory_available=False,
                memory_status="memory_unavailable",
                memories=[],
                reflection_summary="",
                error="; ".join(errors),
            )

        recalled_items = _deduplicate_memories(recalled_items, cross_scope=True)

        # 4. Hindsight Reflect — strictly scoped so customer A's private data never bleeds
        reflection_summary = ""
        if recalled_items:
            has_customer_mem = any(m.scope == "customer" for m in recalled_items)
            reflect_tags = [cust_tag] if has_customer_mem else ["scope:organization"]
            try:
                reflect_res = await _call_sdk(
                    client,
                    "areflect",
                    "reflect",
                    bank_id=self.bank_id,
                    query=(
                        f"Based ONLY on verified stored facts for '{query_text}' (category: {category}), "
                        "summarize what solutions worked, what failed, and cite Ticket #IDs. "
                        "Do not invent dates or ticket numbers, and warn if stored fixes target a different identity provider (e.g. Azure AD vs Okta)."
                    ),
                    context=f"product={product_name or 'general'} version={product_version or 'all'}",
                    tags=reflect_tags,
                    tags_match="all_strict",
                    budget="low",
                )
                reflection_summary = str(getattr(reflect_res, "text", "") or "").strip()
            except Exception as exc:
                logger.warning("Hindsight reflect failed: %s", _format_exc(exc))

        if recalled_items:
            return RecallReflectResult(
                memory_available=True,
                memory_status="memory_retrieved",
                memories=recalled_items,
                reflection_summary=reflection_summary,
                error=None,
            )

        return RecallReflectResult(
            memory_available=True,
            memory_status="no_relevant_memory",
            memories=[],
            reflection_summary="",
            error=None,
        )

    async def get_customer_context(
        self,
        customer_id: int,
        limit: int = 20,
        ticket_owner_map: dict[int, int] | None = None,
        blocked_shared_names: list[str] | None = None,
    ) -> tuple[bool, list[MemoryItemOut], list[MemoryItemOut], str | None]:
        """Fetch real customer-private memories and anonymized organizational memories for ContextPanel."""
        client = self._get_client()
        if client is None:
            return (
                False,
                [],
                [],
                self._init_error or "Hindsight is not configured.",
            )

        cust_tag = customer_scope_tag(customer_id)
        cust_items: list[MemoryItemOut] = []
        org_items: list[MemoryItemOut] = []

        try:
            cust_res = await _call_sdk(
                client,
                "alist_memories",
                "list_memories",
                bank_id=self.bank_id,
                tags=[cust_tag],
                tags_match="all_strict",
                limit=limit,
            )
            for unit in list(getattr(cust_res, "items", []) or []):
                text = str(getattr(unit, "text", "") or "").strip()
                if not text:
                    continue
                meta = getattr(unit, "metadata", None) or {}
                tags = list(getattr(unit, "tags", None) or [])
                if tags and cust_tag not in tags:
                    continue
                meta_cid = meta.get("customer_id")
                if meta_cid is not None and str(meta_cid) != str(customer_id):
                    continue
                parsed_tid = _extract_ticket_id(tags, meta, text)
                if (
                    ticket_owner_map is not None
                    and parsed_tid is not None
                    and parsed_tid in ticket_owner_map
                    and ticket_owner_map[parsed_tid] != customer_id
                ):
                    continue
                cust_items.append(
                    MemoryItemOut(
                        id=str(getattr(unit, "id", f"cust-unit-{len(cust_items)}")),
                        bank_id=self.bank_id,
                        scope="customer",
                        customer_id=customer_id,
                        ticket_id=parsed_tid,
                        category=str(meta.get("category") or "General"),
                        summary=text,
                        solution_tried=str(meta.get("solution_tried") or text),
                        outcome=_extract_outcome(tags, meta, text),
                        source="hindsight",
                        relevance_score=1.0,
                        tags=tags,
                        created_at=datetime.now(timezone.utc),
                    )
                )

            _, org_items, _ = await self.list_recent_memories(
                limit=limit, blocked_shared_names=blocked_shared_names
            )
            return (
                True,
                _deduplicate_memories(cust_items, cross_scope=False),
                _deduplicate_memories(org_items, cross_scope=False),
                None,
            )
        except Exception as exc:
            err_text = _format_exc(exc)
            logger.warning("Hindsight get_customer_context failed: %s", err_text)
            return False, [], [], err_text

    async def list_recent_memories(
        self, limit: int = 12, blocked_shared_names: list[str] | None = None
    ) -> tuple[bool, list[MemoryItemOut], str | None]:
        """List anonymized organizational memories from the configured Hindsight bank."""
        client = self._get_client()
        if client is None:
            return (
                False,
                [],
                self._init_error or "Hindsight is not configured.",
            )

        items: list[MemoryItemOut] = []
        try:
            res = await _call_sdk(
                client,
                "alist_memories",
                "list_memories",
                bank_id=self.bank_id,
                tags=["scope:organization"],
                tags_match="all_strict",
                limit=limit,
            )
            for unit in list(getattr(res, "items", []) or []):
                text = str(getattr(unit, "text", "") or "").strip()
                if not text:
                    continue
                meta = getattr(unit, "metadata", None) or {}
                if meta.get("customer_id") is not None:
                    continue
                text = _strip_shared_involving(text)
                if _contains_blocked_customer_pii(text, blocked_shared_names):
                    continue
                tags = list(getattr(unit, "tags", None) or [])
                items.append(
                    MemoryItemOut(
                        id=str(getattr(unit, "id", f"unit-{len(items)}")),
                        bank_id=self.bank_id,
                        scope="organization",
                        customer_id=None,
                        ticket_id=_extract_ticket_id(tags, meta, text),
                        category=str(meta.get("category") or "General"),
                        summary=text,
                        solution_tried=str(meta.get("solution_tried") or text),
                        outcome=_extract_outcome(tags, meta, text),
                        source="hindsight",
                        relevance_score=1.0,
                        tags=tags,
                        created_at=datetime.now(timezone.utc),
                    )
                )
            return True, _deduplicate_memories(items, cross_scope=False), None
        except Exception as exc:
            err_text = _format_exc(exc)
            logger.warning("Hindsight list_memories failed: %s", err_text)
            return False, [], err_text


memory_service = MemoryService()
