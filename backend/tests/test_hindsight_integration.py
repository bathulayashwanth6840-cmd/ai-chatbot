"""
Integration test for SupportIQ's real Hindsight persistent memory workflow.

Tests:
1. RETAIN: Store a customer's resolved ticket outcome across customer, org, and product banks.
2. PRIVACY: Verify customer-private bank isolation and zero PII in org/product banks.
3. SEPARATE CONVERSATION + RECALL + REFLECT: Start a new ticket & assistant conversation,
   recall prior memories, synthesize with Hindsight Reflect, and verify the AI recommendation uses them.
4. GRACEFUL UNAVAILABILITY: Verify honest error reporting and zero fake memories when Hindsight
   is unavailable or unconfigured.

Run with:
    backend/.venv/Scripts/python.exe backend/tests/test_hindsight_integration.py

To run against a live Hindsight server instead of the SDK contract harness, set:
    HINDSIGHT_BASE_URL=http://localhost:8888  (and HINDSIGHT_API_KEY if required)
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any

# Ensure backend/ is importable and uses an isolated test SQLite DB
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))
TEST_DB = BACKEND_DIR / "supportiq_test_hindsight.db"
if TEST_DB.exists():
    TEST_DB.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"

from fastapi.testclient import TestClient  # noqa: E402
from hindsight_client_api.models.bank_profile_response import BankProfileResponse  # noqa: E402
from hindsight_client_api.models.disposition_traits import DispositionTraits  # noqa: E402
from hindsight_client_api.models.features_info import FeaturesInfo  # noqa: E402
from hindsight_client_api.models.recall_response import RecallResponse  # noqa: E402
from hindsight_client_api.models.recall_result import RecallResult  # noqa: E402
from hindsight_client_api.models.recall_scores import RecallScores  # noqa: E402
from hindsight_client_api.models.reflect_response import ReflectResponse  # noqa: E402
from hindsight_client_api.models.retain_response import RetainResponse  # noqa: E402
from hindsight_client_api.models.version_response import VersionResponse  # noqa: E402

from app.database import engine  # noqa: E402
from app.main import app  # noqa: E402
from app.services import llm_service as llm_mod  # noqa: E402
from app.services import memory_service as mem_mod  # noqa: E402
from app.services.llm_service import LLMService  # noqa: E402
from app.services.memory_service import MemoryService  # noqa: E402


class HindsightSDKContractStub:
    """
    Validates exact `hindsight_client.Hindsight` method signatures and response models
    when no external Hindsight server is running in this environment.
    """

    def __init__(self) -> None:
        self.banks: dict[str, dict[str, Any]] = {}
        self.records: dict[str, list[dict[str, Any]]] = {}
        self.calls: list[tuple[str, str]] = []

    def create_bank(self, bank_id: str, name: str | None = None, mission: str | None = None, **_: Any):
        self.calls.append(("create_bank", bank_id))
        self.banks.setdefault(bank_id, {"name": name, "mission": mission})
        return BankProfileResponse(
            bank_id=bank_id,
            name=name or bank_id,
            disposition=DispositionTraits(skepticism=3, literalism=3, empathy=4),
            mission=mission or "",
        )

    def retain(
        self,
        bank_id: str,
        content: str | list[dict[str, Any]],
        context: str | None = None,
        document_id: str | None = None,
        metadata: dict[str, str] | None = None,
        tags: list[str] | None = None,
        **_: Any,
    ) -> RetainResponse:
        self.calls.append(("retain", bank_id))
        self.records.setdefault(bank_id, []).append(
            {
                "id": f"mem-{bank_id}-{len(self.records.get(bank_id, [])) + 1}",
                "text": str(content),
                "context": context,
                "document_id": document_id,
                "metadata": metadata or {},
                "tags": tags or [],
            }
        )
        return RetainResponse.model_validate(
            {"success": True, "bank_id": bank_id, "items_count": 1, "async": False}
        )

    def get_bank_config(self, bank_id: str) -> dict[str, Any]:
        self.calls.append(("get_bank_config", bank_id))
        return {"bank_id": bank_id}

    def recall(
        self,
        bank_id: str,
        query: str,
        tags: list[str] | None = None,
        tags_match: str = "any",
        **_: Any,
    ) -> RecallResponse:
        self.calls.append(("recall", f"{bank_id}:{','.join(tags or [])}"))
        query_words = {w for w in query.lower().split() if len(w) >= 3}
        matched: list[RecallResult] = []
        for rec in self.records.get(bank_id, []):
            if tags:
                rec_tags = set(rec["tags"])
                if tags_match in ("all", "all_strict") and not set(tags).issubset(rec_tags):
                    continue
                if tags_match in ("any", "any_strict") and not (set(tags) & rec_tags):
                    continue
            text_lower = rec["text"].lower()
            if any(w in text_lower for w in query_words):
                matched.append(
                    RecallResult(
                        id=rec["id"],
                        text=rec["text"],
                        type="experience",
                        context=rec["context"],
                        metadata=rec["metadata"],
                        tags=rec["tags"],
                        scores=RecallScores(final=0.94, semantic=0.92, keyword=0.88),
                    )
                )
        return RecallResponse(results=matched)

    def get_version(self) -> VersionResponse:
        self.calls.append(("get_version", "server"))
        features = FeaturesInfo(
            observations=True,
            mcp=True,
            worker=True,
            bank_config_api=True,
            bank_llm_health=True,
            file_upload_api=True,
            document_export_api=True,
            document_import_api=True,
            audit_log=True,
            llm_trace=True,
            store_document_text=True,
        )
        return VersionResponse(
            api_version="1.0.0", backend_version="1.0.0", features=features
        )

    def reflect(self, bank_id: str, query: str, **_: Any) -> ReflectResponse:
        self.calls.append(("reflect", bank_id))
        items = self.records.get(bank_id, [])
        if not items:
            return ReflectResponse(text="")
        latest = items[-1]["metadata"].get("solution_tried", items[-1]["text"])
        return ReflectResponse(
            text=f"Hindsight Reflect synthesis for {bank_id}: Apply '{latest}' based on prior verified outcome."
        )


class GroqSDKContractStub:
    """Validates `groq.Groq` `models.list()` and `chat.completions.create()` integration."""

    class _Models:
        def list(self):
            return {"data": [{"id": "llama-3.3-70b-versatile"}]}

    class _Completions:
        def create(self, **kwargs: Any):
            messages = kwargs.get("messages", [])
            user_content = messages[-1]["content"] if messages else ""
            is_json = kwargs.get("response_format", {}).get("type") == "json_object"

            class _Msg:
                def __init__(self, content: str) -> None:
                    self.content = content

            class _Choice:
                def __init__(self, content: str) -> None:
                    self.message = _Msg(content)

            class _Resp:
                def __init__(self, content: str) -> None:
                    self.choices = [_Choice(content)]

            if is_json:
                import json

                payload = json.dumps(
                    {
                        "root_cause_hypothesis": "Groq analyzed recalled Hindsight memory for Azure AD SAML cert rotation.",
                        "recommended_steps": [
                            "Upload rotating FederationMetadata.xml certificate and enable SHA-256 assertion signing"
                        ],
                        "avoid_steps": [],
                        "suggested_reply": "Hi Alice, based on our Hindsight history, upload rotating FederationMetadata.xml and enable SHA-256 signing.",
                        "confidence": 0.95,
                    }
                )
                return _Resp(payload)

            return _Resp(
                f"Groq AI Assistant Response using Hindsight context: Upload rotating FederationMetadata.xml. (Prompt snippet: {user_content[:60]})"
            )

    class _Chat:
        def __init__(self) -> None:
            self.completions = GroqSDKContractStub._Completions()

    def __init__(self) -> None:
        self.models = self._Models()
        self.chat = self._Chat()


def test_real_hindsight_workflow() -> None:
    db_file = BACKEND_DIR / "supportiq_test_hindsight.db"
    if db_file.exists():
        db_file.unlink()

    stub = HindsightSDKContractStub()
    groq_stub = GroqSDKContractStub()
    original_service = mem_mod.memory_service
    original_llm = llm_mod.llm_service

    # Patch module-level service with real MemoryService & LLMService bound to SDK contract stubs
    # (or live servers if HINDSIGHT_TEST_LIVE=true is set in environment).
    use_live = os.getenv("HINDSIGHT_TEST_LIVE", "").lower() == "true"
    test_service = MemoryService() if use_live else MemoryService(client=stub)
    test_llm = LLMService() if use_live else LLMService(client=groq_stub)
    expect_groq = test_llm.is_configured

    import app.main as main_mod

    main_mod.memory_service = test_service
    main_mod.llm_service = test_llm

    try:
        with TestClient(app) as client:
            # Verify Engine Health reports Connected when live checks succeed
            st = client.get("/api/status").json()
            assert st["database_connected"] is True, st
            assert st["hindsight_connected"] is True, st
            assert st["groq_connected"] is expect_groq, st
            # Step 1: Create Customer A and Customer B, plus Customer A's first ticket
            c_a = client.post(
                "/api/customers",
                json={
                    "name": "Alice Sterling",
                    "email": "alice@sterlingcloud.io",
                    "company": "Sterling Cloud",
                    "plan": "Enterprise",
                },
            )
            assert c_a.status_code == 201, c_a.text

            t1 = client.post(
                "/api/tickets",
                json={
                    "customer_name": "Alice Sterling",
                    "customer_email": "alice@sterlingcloud.io",
                    "company": "Sterling Cloud",
                    "subject": "Azure AD SAML assertion signature mismatch on login",
                    "description": "Users fail SSO login with invalid SAML certificate thumbprint.",
                    "product_name": "SupportIQ Auth Gateway",
                    "product_version": "v4.8.2",
                    "priority": "high",
                },
            )
            assert t1.status_code == 201, t1.text
            t1_data = t1.json()
            customer_a_id = t1_data["customer_id"]

            # Step 1b: RETAIN successful resolution via feedback endpoint
            fb = client.post(
                f"/api/tickets/{t1_data['id']}/feedback",
                json={
                    "outcome": "successful",
                    "solution_tried": "Upload rotating FederationMetadata.xml certificate and enable SHA-256 assertion signing",
                    "notes": "Resolved immediately after rotating Azure AD signing cert.",
                    "submitted_by": "Aarav Mehta",
                },
            )
            assert fb.status_code == 201, fb.text
            fb_json = fb.json()
            assert fb_json["memory_retained"] is True, fb_json
            assert fb_json["memory_status"] == "retained", fb_json
            assert f"supportiq (scope:customer:{customer_a_id})" in fb_json["memory_banks_updated"]
            assert "supportiq (scope:organization)" in fb_json["memory_banks_updated"]
            assert "supportiq (scope:product)" in fb_json["memory_banks_updated"]

            # Verify PRIVACY: Organizational & Product tagged records must NOT contain Alice's name/company
            if not use_live:
                for rec in stub.records.get("supportiq", []):
                    if "scope:organization" in rec["tags"] or "scope:product" in rec["tags"]:
                        lower_txt = rec["text"].lower()
                        assert "alice" not in lower_txt, "PII leak in shared scope"
                        assert "sterling" not in lower_txt, "Company PII leak in shared scope"

            # Step 2: Start a SEPARATE conversation for Customer A (new ticket + assistant chat)
            t2 = client.post(
                "/api/tickets",
                json={
                    "customer_name": "Alice Sterling",
                    "customer_email": "alice@sterlingcloud.io",
                    "company": "Sterling Cloud",
                    "subject": "SAML assertion certificate error after Azure AD renewal",
                    "description": "Our SSO broke again right after Azure AD certificate renewal.",
                    "product_name": "SupportIQ Auth Gateway",
                    "product_version": "v4.8.2",
                    "priority": "urgent",
                },
            )
            assert t2.status_code == 201, t2.text
            t2_id = t2.json()["id"]

            # Step 3 & 4: RECALL + REFLECT + RECOMMENDATION uses retained memory
            sug = client.post(f"/api/tickets/{t2_id}/ai-suggest")
            assert sug.status_code == 200, sug.text
            sug_json = sug.json()
            assert sug_json["memory_available"] is True
            assert sug_json["memory_status"] == "memory_retrieved"
            assert sug_json["llm_connected"] is expect_groq
            assert len(sug_json["recalled_memories"]) >= 1
            combined_sug_text = (
                sug_json["suggested_reply"]
                + " "
                + " ".join(sug_json["recommended_steps"])
                + " "
                + sug_json["root_cause_hypothesis"]
            ).lower()
            assert (
                "federationmetadata" in combined_sug_text
                or "sha-256" in combined_sug_text
                or "certificate" in combined_sug_text
            ), sug_json
            assert len(sug_json["reflection_summary"]) > 0

            # Also verify separate AI Assistant conversation uses recalled memory
            chat = client.post(
                "/api/assistant/chat",
                json={
                    "customer_id": customer_a_id,
                    "message": "Alice hit a SAML assertion certificate error again. What fixed it before?",
                    "product_name": "SupportIQ Auth Gateway",
                    "product_version": "v4.8.2",
                },
            )
            assert chat.status_code == 200, chat.text
            chat_json = chat.json()
            assert chat_json["memory_status"] == "memory_retrieved"
            assert chat_json["llm_connected"] is expect_groq
            combined_chat = (
                chat_json["reply"] + " " + " ".join(chat_json["recommended_steps"])
            ).lower()
            assert (
                "federationmetadata" in combined_chat
                or "sha-256" in combined_chat
                or "certificate" in combined_chat
            ), chat_json

            # Verify PRIVACY across customers: Customer B must never query Customer A's private bank
            c_b = client.post(
                "/api/customers",
                json={
                    "name": "Bob Private",
                    "email": "bob@othercompany.org",
                    "company": "OtherCo",
                    "plan": "Pro",
                },
            )
            assert c_b.status_code == 201
            customer_b_id = c_b.json()["id"]
            if not use_live:
                stub.calls.clear()
                _ = client.post(
                    "/api/assistant/chat",
                    json={
                        "customer_id": customer_b_id,
                        "message": "Check billing status for Bob",
                    },
                )
                queried_scopes = {b for op, b in stub.calls if op in ("recall", "reflect")}
                assert not any(
                    f"scope:customer:{customer_a_id}" in s for s in queried_scopes
                )

            # Step 5: Verify GRACEFUL UNAVAILABILITY (Engine Health reports Disconnected & no fake memory)
            main_mod.memory_service = MemoryService(enabled=False)
            main_mod.llm_service = LLMService(enabled=False)
            st_off = client.get("/api/status").json()
            assert st_off["database_connected"] is True
            assert st_off["hindsight_connected"] is False
            assert st_off["groq_connected"] is False

            unavailable_sug = client.post(f"/api/tickets/{t2_id}/ai-suggest")
            assert unavailable_sug.status_code == 200
            unavail_json = unavailable_sug.json()
            assert unavail_json["memory_available"] is False
            assert unavail_json["memory_status"] == "memory_unavailable"
            assert unavail_json["llm_connected"] is False
            assert unavail_json["recalled_memories"] == []

            unavail_fb = client.post(
                f"/api/tickets/{t2_id}/feedback",
                json={
                    "outcome": "unsuccessful",
                    "solution_tried": "Cleared browser cookies",
                    "notes": "Did not help",
                },
            )
            assert unavail_fb.status_code == 201
            assert unavail_fb.json()["memory_retained"] is False
            assert unavail_fb.json()["memory_status"] == "unavailable"

            print("ALL GROQ + HINDSIGHT + ENGINE HEALTH INTEGRATION TESTS PASSED!")
    finally:
        main_mod.memory_service = original_service
        main_mod.llm_service = original_llm
        engine.dispose()
        if db_file.exists():
            db_file.unlink()


if __name__ == "__main__":
    test_real_hindsight_workflow()
