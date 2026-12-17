from __future__ import annotations

import json
import logging
import os
from typing import Any

from dotenv import dotenv_values

from ..config import BASE_DIR, settings
from ..models import Customer, Ticket
from ..schemas import (
    AISuggestionOut,
    AssistantChatResponseOut,
    MemoryItemOut,
    MemoryRetrievalStatus,
)

logger = logging.getLogger(__name__)


def _format_fact_line(m: MemoryItemOut) -> str:
    ticket_tag = f"Ticket #{m.ticket_id}" if m.ticket_id is not None else "No Ticket ID"
    scope_label = (
        f"Customer #{m.customer_id} Private History"
        if m.scope == "customer"
        else "Shared Org Knowledge"
        if m.scope == "organization"
        else "Product Knowledge"
    )
    return f"[{scope_label} | {ticket_tag} | {m.outcome.upper()}] {m.summary}"


class LLMService:
    """Generates strictly grounded support recommendations via the official Groq Python SDK."""

    def __init__(self, client: Any | None = None, *, enabled: bool = True) -> None:
        self._client = client
        self._custom_client = client is not None or not enabled
        self._cached_api_key: str = ""
        self._init_error: str | None = None

    def _resolve_credentials(self) -> tuple[str, str]:
        env_vals = dotenv_values(BASE_DIR / ".env")
        api_key = (
            os.getenv("GROQ_API_KEY")
            or str(env_vals.get("GROQ_API_KEY") or "")
            or settings.groq_api_key
        ).strip()
        model = (
            os.getenv("GROQ_MODEL")
            or str(env_vals.get("GROQ_MODEL") or "")
            or settings.groq_model
        ).strip() or "openai/gpt-oss-20b"
        return api_key, model

    @property
    def active_model(self) -> str:
        _, model = self._resolve_credentials()
        return model

    def _get_client(self) -> tuple[Any | None, str]:
        api_key, model = self._resolve_credentials()
        if self._custom_client:
            return self._client, model
        if not api_key:
            self._client = None
            self._cached_api_key = ""
            return None, model

        if self._client is None or self._cached_api_key != api_key:
            try:
                from groq import Groq

                self._client = Groq(api_key=api_key, timeout=15.0)
                self._cached_api_key = api_key
                self._init_error = None
            except Exception as exc:
                self._init_error = f"Groq client initialization failed: {exc}"
                logger.warning(self._init_error)
                self._client = None
                self._cached_api_key = ""
        return self._client, model

    @property
    def is_configured(self) -> bool:
        client, _ = self._get_client()
        return client is not None

    @property
    def provider_name(self) -> str:
        client, model = self._get_client()
        if client is not None:
            return f"Groq ({model})"
        return "Groq (Disconnected)"

    def check_connection(self) -> tuple[bool, str | None]:
        """Perform an actual live API check against Groq and verify the selected model."""
        client, model = self._get_client()
        if client is None:
            return False, self._init_error or "GROQ_API_KEY is not configured in backend/.env"
        try:
            models_resp = client.models.list()
            model_data = getattr(models_resp, "data", None)
            if isinstance(models_resp, dict):
                model_data = models_resp.get("data")
            if isinstance(model_data, list) and model_data:
                available_ids = {
                    m.get("id") if isinstance(m, dict) else getattr(m, "id", None)
                    for m in model_data
                }
                if available_ids and model not in available_ids:
                    return (
                        False,
                        f"Configured GROQ_MODEL '{model}' was not found in available Groq models",
                    )
            return True, None
        except Exception as exc:
            logger.warning("Groq live connection check failed: %s", exc)
            return False, str(exc)

    def generate_suggestion(
        self,
        *,
        ticket: Ticket,
        recalled_memories: list[MemoryItemOut],
        reflection_summary: str,
        memory_available: bool,
        memory_status: MemoryRetrievalStatus,
        memory_error: str | None,
        memory_provider: str,
    ) -> AISuggestionOut:
        conversation = "\n".join(
            f"- {m.sender.upper()}: {m.content}" for m in ticket.messages
        )
        cust_memories = [m for m in recalled_memories if m.scope == "customer"]
        shared_memories = [m for m in recalled_memories if m.scope != "customer"]

        memory_context = (
            "Customer-Specific Memories:\n"
            + (
                "\n".join(f"- {_format_fact_line(m)}" for m in cust_memories)
                if cust_memories
                else "None found for this customer."
            )
            + "\n\nShared Organizational / Product Memories:\n"
            + (
                "\n".join(f"- {_format_fact_line(m)}" for m in shared_memories)
                if shared_memories
                else "None found."
            )
            if memory_status == "memory_retrieved" and recalled_memories
            else "No relevant historical memories retrieved from Hindsight."
        )

        client, model = self._get_client()
        llm_error: str | None = None
        if client is not None:
            try:
                return self._call_groq_for_ticket(
                    client=client,
                    model=model,
                    ticket=ticket,
                    conversation=conversation,
                    memory_context=memory_context,
                    recalled_memories=recalled_memories,
                    reflection_summary=reflection_summary,
                    memory_available=memory_available,
                    memory_status=memory_status,
                    memory_error=memory_error,
                    memory_provider=memory_provider,
                )
            except Exception as exc:
                llm_error = f"Groq API call failed: {exc}"
                logger.warning(llm_error)
        else:
            llm_error = self._init_error or "GROQ_API_KEY is not configured in backend/.env"

        return self._fallback_ticket_suggestion(
            ticket=ticket,
            recalled_memories=recalled_memories,
            reflection_summary=reflection_summary,
            memory_available=memory_available,
            memory_status=memory_status,
            memory_error=memory_error,
            memory_provider=memory_provider,
            llm_error=llm_error,
        )

    def _call_groq_for_ticket(
        self,
        *,
        client: Any,
        model: str,
        ticket: Ticket,
        conversation: str,
        memory_context: str,
        recalled_memories: list[MemoryItemOut],
        reflection_summary: str,
        memory_available: bool,
        memory_status: MemoryRetrievalStatus,
        memory_error: str | None,
        memory_provider: str,
    ) -> AISuggestionOut:
        system_prompt = (
            "You are SupportIQ, an enterprise customer support AI assistant.\n"
            "STRICT GROUNDING RULES:\n"
            "1. ONLY reference historical tickets, dates, errors, or past resolutions that appear verbatim in "
            "Hindsight Recalled Memories or Hindsight Reflection below.\n"
            "2. NEVER invent ticket IDs, dates, error messages, or customer history. Never present unverified assumptions as verified root causes.\n"
            "3. Cite the source Ticket #ID and scope whenever available.\n"
            "4. PROVIDER BOUNDARY: Check whether the ticket's identity/cloud provider matches each memory (e.g., Okta SAML != Azure AD). "
            "Never recommend Azure AD certificates or FederationMetadata.xml as a verified root cause for an Okta SAML ticket; if an older memory mentions a different provider, note the mismatch explicitly.\n"
            "5. If Customer-Specific Memories is 'None found for this customer.', state clearly that no "
            "customer-specific history was found, and label any org/product memories as shared patterns.\n"
            "6. Respond strictly in valid JSON with keys: "
            "root_cause_hypothesis (string), recommended_steps (list of strings), "
            "avoid_steps (list of strings), suggested_reply (string), confidence (float 0.0 to 1.0)."
        )

        user_prompt = (
            f"Customer: {ticket.customer.name} ({ticket.customer.company}, {ticket.customer.plan})\n"
            f"Current Ticket #{ticket.id} | Product: {ticket.product_name} {ticket.product_version}\n"
            f"Category: {ticket.category} | Priority: {ticket.priority}\n"
            f"Subject: {ticket.subject}\n"
            f"Description: {ticket.description}\n\n"
            f"Conversation:\n{conversation}\n\n"
            f"Memory Status: {memory_status}\n"
            f"{memory_context}\n\n"
            f"Hindsight Reflection:\n{reflection_summary or 'None'}\n\n"
            "Return JSON only."
        )

        completion = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
            response_format={"type": "json_object"},
        )

        parsed: dict[str, Any] = json.loads(completion.choices[0].message.content or "{}")
        return AISuggestionOut(
            ticket_id=ticket.id,
            suggested_reply=str(parsed.get("suggested_reply", "")),
            root_cause_hypothesis=str(parsed.get("root_cause_hypothesis", "")),
            recommended_steps=[str(s) for s in parsed.get("recommended_steps", [])],
            avoid_steps=[str(s) for s in parsed.get("avoid_steps", [])],
            confidence=float(
                parsed.get(
                    "confidence",
                    0.85 if memory_status == "memory_retrieved" else 0.65,
                )
            ),
            recalled_memories=recalled_memories,
            reflection_summary=reflection_summary,
            memory_available=memory_available,
            memory_status=memory_status,
            memory_error=memory_error,
            llm_connected=True,
            llm_error=None,
            llm_provider=f"Groq ({model})",
            memory_provider=memory_provider,
        )

    def _fallback_ticket_suggestion(
        self,
        *,
        ticket: Ticket,
        recalled_memories: list[MemoryItemOut],
        reflection_summary: str,
        memory_available: bool,
        memory_status: MemoryRetrievalStatus,
        memory_error: str | None,
        memory_provider: str,
        llm_error: str | None,
    ) -> AISuggestionOut:
        worked = [m.solution_tried for m in recalled_memories if m.outcome == "worked"]
        failed = [m.solution_tried for m in recalled_memories if m.outcome == "failed"]
        first_name = ticket.customer.name.split()[0]

        if memory_status == "memory_retrieved" and (worked or reflection_summary):
            steps = worked[:3] if worked else [reflection_summary]
            root_cause = (
                reflection_summary
                or f"Hindsight recalled {len(recalled_memories)} relevant memory item(s)."
            )
            reply = (
                f"Hi {first_name},\n\n"
                f"Based on retrieved Hindsight records for \"{ticket.subject}\" "
                f"on {ticket.product_name} {ticket.product_version}:\n\n"
                f"1. {steps[0]}\n"
                + (
                    f"\nSkipping previously unsuccessful step: {failed[0]}."
                    if failed
                    else ""
                )
                + "\n\nPlease let us know once you have tested this."
            )
            confidence = 0.85
        else:
            steps = [
                f"Collect diagnostic logs for {ticket.product_name} {ticket.product_version}",
                f"Inspect recent {ticket.category} configuration changes for {ticket.customer.company}",
                "Record resolution feedback once verified so Hindsight retains the outcome",
            ]
            reason = (
                "Groq LLM and Hindsight memory are currently disconnected"
                if memory_status == "memory_unavailable"
                else "No relevant prior memory was found in Hindsight for this issue"
            )
            root_cause = f"{reason}."
            reply = (
                f"Hi {first_name},\n\n"
                f"Thanks for reporting \"{ticket.subject}\" on {ticket.product_name} {ticket.product_version}. "
                "Could you share any recent configuration changes or error logs so we can investigate?"
            )
            confidence = 0.55

        return AISuggestionOut(
            ticket_id=ticket.id,
            suggested_reply=reply,
            root_cause_hypothesis=root_cause,
            recommended_steps=steps,
            avoid_steps=failed[:3],
            confidence=confidence,
            recalled_memories=recalled_memories,
            reflection_summary=reflection_summary,
            memory_available=memory_available,
            memory_status=memory_status,
            memory_error=memory_error,
            llm_connected=False,
            llm_error=llm_error,
            llm_provider="Groq (Disconnected)",
            memory_provider=memory_provider,
        )

    def generate_assistant_reply(
        self,
        *,
        customer: Customer,
        query: str,
        recalled_memories: list[MemoryItemOut],
        reflection_summary: str,
        memory_available: bool,
        memory_status: MemoryRetrievalStatus,
        memory_error: str | None,
        memory_provider: str,
    ) -> AssistantChatResponseOut:
        cust_memories = [m for m in recalled_memories if m.scope == "customer"]
        shared_memories = [m for m in recalled_memories if m.scope != "customer"]
        retrieved_facts = [_format_fact_line(m) for m in recalled_memories]

        worked = [m.solution_tried for m in recalled_memories if m.outcome == "worked"]
        failed = [m.solution_tried for m in recalled_memories if m.outcome == "failed"]
        llm_error: str | None = None

        client, model = self._get_client()
        if client is not None:
            try:
                cust_block = (
                    "\n".join(f"- {_format_fact_line(m)}" for m in cust_memories)
                    if cust_memories
                    else "NONE (No previous customer-specific history found in Hindsight for this customer.)"
                )
                shared_block = (
                    "\n".join(f"- {_format_fact_line(m)}" for m in shared_memories)
                    if shared_memories
                    else "NONE"
                )

                system_prompt = (
                    "You are SupportIQ AI, an enterprise support assistant grounded strictly in Hindsight memory.\n"
                    "MANDATORY RULES:\n"
                    "1. NEVER invent, extrapolate, or give hypothetical examples of ticket numbers (e.g. never write 'e.g., Ticket #9'), dates, error messages, or resolutions.\n"
                    "2. Only state historical facts that appear verbatim in the Retrieved Hindsight blocks below. Never present unverified assumptions as verified root causes.\n"
                    "3. Whenever a Ticket #ID is shown in a memory, cite both Ticket #ID and source scope explicitly (e.g., `Ticket #1 · Customer #1`).\n"
                    "4. PROVIDER BOUNDARY: Do NOT apply Azure AD fixes (such as Azure AD SP certificates or FederationMetadata.xml) to an Okta SAML issue as a verified root cause; if an older record mentions a mismatched provider, explicitly flag that discrepancy.\n"
                    "5. If Customer-Specific Hindsight Memories is NONE, explicitly state that no previous "
                    "history was found in Hindsight for this customer. Do NOT attribute Shared Org/Product memories "
                    "as this customer's personal history.\n"
                    "6. Format your answer in clean GitHub-Flavored Markdown with these exact headings:\n"
                    "### Retrieved Hindsight Facts\n"
                    "(State exact retrieved facts with Ticket #ID, or state explicitly that no matching history was found)\n\n"
                    "### AI-Generated Recommendations\n"
                    "(Provide clearly labelled AI recommendations based on Hindsight Reflection and technical guidance)"
                )

                user_prompt = (
                    f"Selected Customer: {customer.name} (customer_id={customer.id}, company={customer.company})\n"
                    f"Agent Query: {query}\n"
                    f"Memory Status: {memory_status}\n\n"
                    f"Customer-Specific Hindsight Memories (belonging ONLY to customer_id={customer.id}):\n{cust_block}\n\n"
                    f"Shared Organizational / Product Hindsight Memories (anonymized cross-customer patterns):\n{shared_block}\n\n"
                    f"Hindsight Reflect Synthesis:\n{reflection_summary or 'None'}"
                )

                completion = client.chat.completions.create(
                    model=model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    temperature=0.1,
                )
                reply_text = completion.choices[0].message.content or ""
                mapped_status = (
                    "no_memory_found"
                    if memory_status == "no_relevant_memory"
                    else memory_status
                )
                return AssistantChatResponseOut(
                    reply=reply_text,
                    memory_available=memory_available,
                    memory_status=mapped_status,
                    memory_error=memory_error,
                    customer_memory_count=len(cust_memories),
                    shared_memory_count=len(shared_memories),
                    retrieved_facts=retrieved_facts,
                    matched_memories=recalled_memories,
                    reflection_summary=reflection_summary,
                    recommended_steps=worked[:3],
                    avoid_steps=failed[:3],
                    llm_connected=True,
                    llm_error=None,
                    llm_provider=f"Groq ({model})",
                    memory_provider=memory_provider,
                )
            except Exception as exc:
                llm_error = f"Groq API call failed: {exc}"
                logger.warning(llm_error)
        else:
            llm_error = self._init_error or "GROQ_API_KEY is not configured in backend/.env"

        if memory_status == "memory_retrieved":
            facts_md = "\n".join(f"- {f}" for f in retrieved_facts)
            reply_text = (
                f"### Retrieved Hindsight Facts\n{facts_md}\n\n"
                f"### AI-Generated Recommendations\n"
                f"Groq LLM is currently unavailable ({llm_error}). "
                + (f"Hindsight Reflection: {reflection_summary}" if reflection_summary else "")
            )
            mapped_status = "memory_retrieved"
        elif memory_status == "no_relevant_memory":
            reply_text = (
                f"### Retrieved Hindsight Facts\n"
                f"No previous history was found in Hindsight for **{customer.name}** ({customer.company}) matching \"{query}\".\n\n"
                f"### AI-Generated Recommendations\n"
                f"Groq LLM is currently unavailable ({llm_error}). Gather diagnostic logs and store the final resolution in Hindsight once resolved."
            )
            mapped_status = "no_memory_found"
        else:
            reply_text = (
                f"### Retrieved Hindsight Facts\n"
                f"Hindsight memory is currently unavailable ({memory_error or 'not configured'}).\n\n"
                f"### AI-Generated Recommendations\n"
                f"Groq LLM is currently unavailable ({llm_error})."
            )
            mapped_status = "memory_unavailable"

        return AssistantChatResponseOut(
            reply=reply_text,
            memory_available=memory_available,
            memory_status=mapped_status,
            memory_error=memory_error,
            customer_memory_count=len(cust_memories),
            shared_memory_count=len(shared_memories),
            retrieved_facts=retrieved_facts,
            matched_memories=recalled_memories,
            reflection_summary=reflection_summary,
            recommended_steps=worked[:3],
            avoid_steps=failed[:3],
            llm_connected=False,
            llm_error=llm_error,
            llm_provider="Groq (Disconnected)",
            memory_provider=memory_provider,
        )


llm_service = LLMService()
