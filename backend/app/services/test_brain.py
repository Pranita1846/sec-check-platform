import json
import os
import re
from typing import Any

import httpx

TEST_MODULES: list[dict[str, Any]] = [
    # Pillar 1: Static Security & Supply Chain
    {
        "id": "sast_code_scan",
        "pillar": "static",
        "name": "SAST Vulnerability Scan",
        "description": "Scans source AST & code for SQL injection, eval/exec, shell injection, XSS, and weak crypto.",
        "estimated_sec": 4,
    },
    {
        "id": "secret_leak_scan",
        "pillar": "static",
        "name": "Secret & API Key Scan",
        "description": "Detects hardcoded API keys, JWT secrets, private keys, and exposed .env files.",
        "estimated_sec": 3,
    },
    {
        "id": "dependency_audit",
        "pillar": "static",
        "name": "SBOM & Library Audit",
        "description": "Audits every discovered library version for unpinned dependencies and risky supply-chain patterns.",
        "estimated_sec": 3,
    },
    {
        "id": "container_hygiene",
        "pillar": "static",
        "name": "Dockerfile Hardening Audit",
        "description": "Checks for root container execution, :latest base images, secret ENVs, and exposed ports.",
        "estimated_sec": 2,
    },
    # Pillar 2: Functional & Automated QA
    {
        "id": "unit_function_tests",
        "pillar": "functional",
        "name": "Automated Function Unit Tests",
        "description": "Extracts functions from your source box, generates syntax-verified unit tests, and checks compile health.",
        "estimated_sec": 6,
    },
    {
        "id": "api_endpoint_tests",
        "pillar": "functional",
        "name": "API Route & Contract Tests",
        "description": "Generates integration tests for discovered FastAPI/Flask/Express endpoints and validates route schemas.",
        "estimated_sec": 5,
    },
    {
        "id": "auth_access_tests",
        "pillar": "functional",
        "name": "Auth & Access Control Tests",
        "description": "Verifies protected routes enforce authentication guards and generates 401/403 boundary tests.",
        "estimated_sec": 4,
    },
    {
        "id": "ai_llm_safety",
        "pillar": "functional",
        "name": "AI / LLM Safety & Prompt Checks",
        "description": "Audits LLM SDK calls for prompt injection concatenation, key leaks, and unvalidated outputs.",
        "estimated_sec": 4,
    },
    # Pillar 3: Dynamic & Fuzzing
    {
        "id": "input_fuzz_checks",
        "pillar": "dynamic",
        "name": "Input Fuzz & Boundary Suite",
        "description": "Generates malformed payload, SQLi/XSS boundary, and negative edge-case test vectors for your endpoints.",
        "estimated_sec": 5,
    },
    {
        "id": "live_header_probe",
        "pillar": "dynamic",
        "name": "Live HTTP & Header Security Probe",
        "description": "Probes live staging URLs for CSP, HSTS, X-Frame-Options, server banners, and endpoint availability.",
        "estimated_sec": 4,
    },
    # Pillar 4: Non-Functional & Code Quality
    {
        "id": "code_quality_complexity",
        "pillar": "non_functional",
        "name": "Function Complexity & Code Health",
        "description": "Measures long functions, high parameter counts, bare exception traps, and maintainability risks.",
        "estimated_sec": 4,
    },
    {
        "id": "load_stress_plan",
        "pillar": "non_functional",
        "name": "k6 Load & Latency Script Suite",
        "description": "Generates a runnable k6 concurrent virtual-user stress test targeting your discovered API routes.",
        "estimated_sec": 3,
    },
]

VALID_MODULE_IDS = {m["id"] for m in TEST_MODULES}

TEST_PACKAGES: list[dict[str, Any]] = [
    {
        "id": "static_pulse",
        "name": "Static Security Pulse",
        "badge": "FAST GATE",
        "description": "Code vulnerabilities, leaked secrets, dependency hygiene, and Dockerfile checks.",
        "modules": ["sast_code_scan", "secret_leak_scan", "dependency_audit", "container_hygiene"],
    },
    {
        "id": "functional_qa",
        "name": "Function & API Verification",
        "badge": "QA FOCUS",
        "description": "Checks that your functions compile, stay maintainable, and generates unit + API + auth tests.",
        "modules": [
            "unit_function_tests",
            "api_endpoint_tests",
            "auth_access_tests",
            "code_quality_complexity",
        ],
    },
    {
        "id": "full_security_qa",
        "name": "Full Security & QA Audit",
        "badge": "RECOMMENDED",
        "description": "Complete 4-pillar sweep combining static security, generated functional tests, fuzzing, and load script.",
        "modules": [
            "sast_code_scan",
            "secret_leak_scan",
            "dependency_audit",
            "container_hygiene",
            "unit_function_tests",
            "api_endpoint_tests",
            "auth_access_tests",
            "input_fuzz_checks",
            "code_quality_complexity",
            "load_stress_plan",
        ],
    },
    {
        "id": "resilience_lab",
        "name": "API Fuzz & Resilience Lab",
        "badge": "STRESS",
        "description": "Focuses on live endpoints, header hardening, fuzz vectors, and k6 concurrency stress scripts.",
        "modules": ["api_endpoint_tests", "input_fuzz_checks", "live_header_probe", "load_stress_plan"],
    },
]


def get_catalog() -> dict[str, Any]:
    return {"packages": TEST_PACKAGES, "modules": TEST_MODULES}


def _try_gemini_plan(prompt: str, profile_data: dict[str, Any]) -> dict[str, Any] | None:
    """Optional Gemini AI enhancement when GEMINI_API_KEY is set in backend/.env."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    compact_profile = {
        "languages": profile_data.get("languages", []),
        "frameworks": profile_data.get("frameworks", []),
        "dependency_count": profile_data.get("dependency_count", 0),
        "has_dockerfile": profile_data.get("has_dockerfile", False),
        "ai_llm_detected": profile_data.get("ai_llm_detected", False),
        "static_routes_count": (profile_data.get("architecture") or {}).get("static_routes_count", 0),
        "exposed_env_files": (profile_data.get("runtime_surface") or {}).get("exposed_env_files", []),
        "is_live_url": bool(profile_data.get("target_url")),
    }

    system_prompt = (
        "You are VeriDock's software testing architect. Convert the user's request and project profile "
        "into a JSON test plan using ONLY these valid module IDs: "
        f"{sorted(VALID_MODULE_IDS)}. "
        "Return strict JSON with keys: recommended_preset (one of static_pulse, functional_qa, full_security_qa, resilience_lab, custom), "
        "selected_modules (array of valid IDs), intent_tags (2-4 short tags), reasoning (2-4 concise bullet strings)."
    )

    try:
        resp = httpx.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}",
            json={
                "contents": [
                    {
                        "parts": [
                            {
                                "text": f"{system_prompt}\n\nProject profile: {json.dumps(compact_profile)}\nUser prompt: {prompt}"
                            }
                        ]
                    }
                ],
                "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
            },
            timeout=12.0,
        )
        if resp.status_code != 200:
            return None
        text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)
        mods = [m for m in parsed.get("selected_modules", []) if m in VALID_MODULE_IDS]
        if not mods:
            return None
        return {
            "recommended_preset": parsed.get("recommended_preset", "custom"),
            "selected_modules": mods,
            "intent_tags": parsed.get("intent_tags", ["AI Planned"])[:5],
            "reasoning": parsed.get("reasoning", [])[:5],
            "ai_powered": True,
        }
    except Exception:
        return None


def recommend_test_plan(prompt: str, profile_data: dict[str, Any]) -> dict[str, Any]:
    """Converts a natural-language user prompt + Step 1 Blueprint into a recommended testing plan."""
    arch = profile_data.get("architecture") or {}
    ext = profile_data.get("external_dependencies") or {}
    runtime = profile_data.get("runtime_surface") or {}

    focus_targets = {
        "languages": profile_data.get("languages", []),
        "frameworks": profile_data.get("frameworks", []),
        "routes_detected": arch.get("static_routes_count", profile_data.get("detected_routes_count", 0)),
        "dependencies_count": profile_data.get("dependency_count", 0),
        "has_container": bool(profile_data.get("has_dockerfile") or profile_data.get("auto_generated_dockerfile")),
        "ai_detected": bool(profile_data.get("ai_llm_detected")),
        "exposed_env_files": runtime.get("exposed_env_files", []),
    }

    # Try Gemini AI first if API key is configured; otherwise run deterministic Brain instantly
    ai_result = _try_gemini_plan(prompt, profile_data)
    if ai_result:
        ai_result["focus_targets"] = focus_targets
        return ai_result

    low = prompt.lower()
    selected: list[str] = []
    intent_tags: list[str] = []
    reasoning: list[str] = []

    def add_mod(mid: str) -> None:
        if mid in VALID_MODULE_IDS and mid not in selected:
            selected.append(mid)

    # 1. Functional / "check my functions are working properly" intent
    if re.search(r"\b(function|functions|work|working|logic|unit|bug|qa|test case|feature|behaviour|behavior)\b", low):
        intent_tags.append("Functional QA")
        add_mod("unit_function_tests")
        add_mod("code_quality_complexity")
        reasoning.append(
            "Enabled Automated Function Unit Tests & Complexity Health to verify your functions compile, stay clean, and generate runnable unit tests."
        )
        if focus_targets["routes_detected"] > 0 or re.search(r"\b(api|route|endpoint|backend)\b", low):
            add_mod("api_endpoint_tests")
            reasoning.append(
                f"Added API Route & Contract Tests for the {focus_targets['routes_detected']} endpoint(s) discovered in Step 1."
            )

    # 2. Recheck / Regression / Full Audit intent
    if re.search(r"\b(recheck|re-check|retest|regression|everything|full|complete|all|production|deploy|ship)\b", low):
        intent_tags.append("Full Recheck")
        for m in ("sast_code_scan", "secret_leak_scan", "unit_function_tests", "api_endpoint_tests", "dependency_audit"):
            add_mod(m)
        reasoning.append(
            "Detected a recheck/full verification request—paired functional test generation with SAST, secret, and dependency regression checks."
        )

    # 3. Security / Vulnerability / Hack / Auth intent
    if re.search(r"\b(sec|security|vuln|hack|inject|sqli|xss|secret|key|leak|auth|login|token|jwt|safe)\b", low):
        intent_tags.append("Security Audit")
        add_mod("sast_code_scan")
        add_mod("secret_leak_scan")
        add_mod("dependency_audit")
        if re.search(r"\b(auth|login|token|jwt|rbac|role|permission)\b", low) or ext.get("auth_and_security"):
            add_mod("auth_access_tests")
            reasoning.append("Added Auth & Access Control verification because authentication components were detected.")
        add_mod("input_fuzz_checks")
        reasoning.append("Enabled SAST, Secret Leak Scan, SBOM Audit, and Input Fuzzing to check for exploitable weaknesses.")

    # 4. Container / Docker intent
    if re.search(r"\b(docker|container|image|deploy|k8s|kubernetes)\b", low) or profile_data.get("has_dockerfile"):
        add_mod("container_hygiene")
        if re.search(r"\b(docker|container|image)\b", low):
            intent_tags.append("Container Hardening")
            reasoning.append("Enabled Dockerfile Hardening Audit for base-image pinning and non-root container checks.")

    # 5. Performance / Load / Stress / Live URL intent
    if re.search(r"\b(load|stress|speed|fast|latency|scale|traffic|performance|k6|concurrent)\b", low):
        intent_tags.append("Load & Stress")
        add_mod("load_stress_plan")
        reasoning.append("Added k6 Load & Latency Script generation to benchmark concurrent request handling.")

    if profile_data.get("target_url") or re.search(r"\b(live|url|header|cors|staging|website)\b", low):
        add_mod("live_header_probe")
        if profile_data.get("target_url"):
            intent_tags.append("Live Surface")
            reasoning.append("Included Live HTTP & Security Header Probe for the configured live service URL.")

    # 6. Auto-contextual safety additions from Step 1 Blueprint
    if profile_data.get("ai_llm_detected") or re.search(r"\b(ai|llm|prompt|gemini|openai|gpt)\b", low):
        add_mod("ai_llm_safety")
        intent_tags.append("AI Safety")
        reasoning.append("Unlocked AI/LLM Safety checks because AI SDK usage was detected in your Step 1 blueprint.")

    if runtime.get("exposed_env_files"):
        add_mod("secret_leak_scan")
        reasoning.append("Auto-included Secret Leak Scan because a real .env file was flagged during Step 1 upload.")

    # Fallback if prompt was very generic (e.g., "check my project")
    if not selected:
        intent_tags.append("Balanced Audit")
        selected = [
            "sast_code_scan",
            "secret_leak_scan",
            "dependency_audit",
            "unit_function_tests",
            "api_endpoint_tests",
            "code_quality_complexity",
        ]
        reasoning.append(
            "Selected a balanced Security + Function Verification suite tailored to your Step 1 stack blueprint."
        )

    # Pick closest preset label
    sel_set = set(selected)
    if sel_set >= {"sast_code_scan", "unit_function_tests", "api_endpoint_tests", "input_fuzz_checks"}:
        preset = "full_security_qa"
    elif "unit_function_tests" in sel_set and "sast_code_scan" not in sel_set:
        preset = "functional_qa"
    elif "sast_code_scan" in sel_set and "unit_function_tests" not in sel_set:
        preset = "static_pulse"
    elif "load_stress_plan" in sel_set and "sast_code_scan" not in sel_set:
        preset = "resilience_lab"
    else:
        preset = "custom"

    return {
        "recommended_preset": preset,
        "selected_modules": selected,
        "intent_tags": intent_tags or ["Custom Plan"],
        "reasoning": reasoning,
        "focus_targets": focus_targets,
        "ai_powered": False,
    }