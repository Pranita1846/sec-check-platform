import json
import os
import re
import shutil
import stat
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx

try:
    import tomllib
except ImportError:  # pragma: no cover
    tomllib = None

from app.services.storage_box import (
    MAX_SINGLE_FILE_BYTES,
    STRIP_DIRS,
    STRIP_EXTENSIONS,
    pack_directory_to_box,
    pack_single_file_to_box,
    unpack_box_to_dir,
)

IGNORED_DIRS = {
    ".git",
    "node_modules",
    "venv",
    ".venv",
    "env",
    "__pycache__",
    ".pytest_cache",
    "dist",
    "build",
    ".next",
    ".nuxt",
    "target",
    "coverage",
}

EXTENSION_LANG_MAP = {
    ".py": "Python",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".java": "Java",
    ".go": "Go",
    ".rs": "Rust",
    ".rb": "Ruby",
    ".php": "PHP",
    ".cs": "C#",
    ".sql": "SQL",
    ".sh": "Shell",
    ".tf": "Terraform",
}

SOURCE_SCAN_EXTENSIONS = {
    ".py", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".go", ".java", ".rb", ".php", ".cs", ".rs"
}

FRAMEWORK_MAP = {
    "react": "React",
    "next": "Next.js",
    "vue": "Vue",
    "nuxt": "Nuxt",
    "svelte": "Svelte",
    "@angular/core": "Angular",
    "express": "Express",
    "@nestjs/core": "NestJS",
    "fastify": "Fastify",
    "vite": "Vite",
    "tailwindcss": "Tailwind CSS",
    "fastapi": "FastAPI",
    "flask": "Flask",
    "django": "Django",
    "starlette": "Starlette",
    "sqlalchemy": "SQLAlchemy",
    "pydantic": "Pydantic",
    "streamlit": "Streamlit",
    "pytest": "Pytest",
    "playwright": "Playwright",
    "@playwright/test": "Playwright",
    "jest": "Jest",
    "vitest": "Vitest",
    "gin": "Gin (Go)",
    "spring-boot-starter-web": "Spring Boot",
}

EXTERNAL_SERVICE_RULES: dict[str, dict[str, str]] = {
    "databases_and_storage": {
        "psycopg": "PostgreSQL",
        "psycopg2": "PostgreSQL",
        "psycopg2-binary": "PostgreSQL",
        "asyncpg": "PostgreSQL",
        "pg": "PostgreSQL",
        "supabase": "Supabase",
        "@supabase/supabase-js": "Supabase",
        "pymongo": "MongoDB",
        "motor": "MongoDB",
        "mongoose": "MongoDB",
        "mongodb": "MongoDB",
        "redis": "Redis",
        "ioredis": "Redis",
        "pymysql": "MySQL",
        "mysql2": "MySQL",
        "mysql-connector-python": "MySQL",
        "prisma": "Prisma ORM",
        "@prisma/client": "Prisma ORM",
        "firebase": "Firebase",
        "firebase-admin": "Firebase",
        "elasticsearch": "Elasticsearch",
        "minio": "MinIO / S3",
        "sqlalchemy": "SQL Database (SQLAlchemy)",
        "alembic": "Database Migrations (Alembic)",
    },
    "ai_and_llm": {
        "openai": "OpenAI",
        "anthropic": "Anthropic Claude",
        "google-genai": "Google Gemini",
        "google-generativeai": "Google Gemini",
        "@google/genai": "Google Gemini",
        "@google/generative-ai": "Google Gemini",
        "langchain": "LangChain",
        "llama-index": "LlamaIndex",
        "transformers": "HuggingFace Transformers",
        "torch": "PyTorch",
        "tensorflow": "TensorFlow",
        "xgboost": "XGBoost",
        "scikit-learn": "scikit-learn",
        "crewai": "CrewAI",
        "autogen": "AutoGen",
        "groq": "Groq",
        "ollama": "Ollama",
    },
    "auth_and_security": {
        "pyjwt": "JWT Auth",
        "python-jose": "JWT Auth",
        "jsonwebtoken": "JWT Auth",
        "passlib": "Password Hashing",
        "bcrypt": "Bcrypt",
        "bcryptjs": "Bcrypt",
        "argon2-cffi": "Argon2",
        "next-auth": "NextAuth",
        "@clerk/nextjs": "Clerk Auth",
        "auth0": "Auth0",
        "passport": "Passport.js",
        "authlib": "OAuth / Authlib",
    },
    "payments_and_comms": {
        "stripe": "Stripe Payments",
        "razorpay": "Razorpay Payments",
        "twilio": "Twilio SMS/Voice",
        "sendgrid": "SendGrid Email",
        "@sendgrid/mail": "SendGrid Email",
        "resend": "Resend Email",
        "nodemailer": "SMTP / Nodemailer",
        "pusher": "Pusher Realtime",
        "socket.io": "Socket.IO",
        "websockets": "WebSockets",
    },
    "cloud_and_infra": {
        "boto3": "AWS SDK",
        "@aws-sdk/client-s3": "AWS S3",
        "aws-sdk": "AWS SDK",
        "google-cloud-storage": "Google Cloud Storage",
        "azure-storage-blob": "Azure Blob Storage",
        "sentry-sdk": "Sentry Monitoring",
        "@sentry/react": "Sentry Monitoring",
        "@sentry/node": "Sentry Monitoring",
        "celery": "Celery Task Queue",
        "pika": "RabbitMQ",
        "kafka-python": "Apache Kafka",
        "docker": "Docker Engine SDK",
        "httpx": "HTTP Client (httpx)",
        "axios": "HTTP Client (Axios)",
        "requests": "HTTP Client (Requests)",
    },
}

NOISE_DOMAINS = {
    "localhost",
    "127.0.0.1",
    "0.0.0.0",
    "example.com",
    "example.org",
    "w3.org",
    "www.w3.org",
    "json-schema.org",
    "schemas.openxmlformats.org",
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "github.com",
    "raw.githubusercontent.com",
    "npmjs.org",
    "registry.npmjs.org",
    "pypi.org",
    "mozilla.org",
    "developer.mozilla.org",
    "reactjs.org",
    "react.dev",
    "vitejs.dev",
    "tailwindcss.com",
    "opensource.org",
    "apache.org",
    "www.apache.org",
    "mit-license.org",
    "creativecommons.org",
}

SECURITY_HEADERS = [
    "content-security-policy",
    "strict-transport-security",
    "x-frame-options",
    "x-content-type-options",
]

ENTRYPOINT_NAMES = {
    "main.py",
    "app.py",
    "wsgi.py",
    "asgi.py",
    "manage.py",
    "server.js",
    "server.ts",
    "index.js",
    "index.ts",
    "main.tsx",
    "main.go",
    "main.rs",
}


def _handle_remove_readonly(func, path, _exc_info):
    """Windows marks files inside .git as read-only; unlock before deleting temp dir."""
    os.chmod(path, stat.S_IWRITE)
    func(path)


def _validate_http_url(url: str) -> str:
    clean = url.strip()
    parsed = urlparse(clean)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("URL must start with http:// or https:// and include a valid host.")
    if clean.startswith("-"):
        raise ValueError("Invalid URL format.")
    return clean


def parse_dockerfile_content(content: str) -> dict[str, Any]:
    """Inspects a Dockerfile for base images, exposed ports, non-root user, and basic hygiene."""
    base_images: list[str] = []
    exposed_ports: list[int] = []
    uses_non_root = False
    warnings: list[str] = []

    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        upper = line.upper()

        if upper.startswith("FROM "):
            parts = line.split()
            if len(parts) >= 2:
                img = parts[1]
                base_images.append(img)
                if img.endswith(":latest") or ":" not in img:
                    warnings.append(f"Base image '{img}' is not pinned to a specific version tag.")

        elif upper.startswith("EXPOSE "):
            for token in line.split()[1:]:
                port_str = token.split("/")[0]
                if port_str.isdigit():
                    exposed_ports.append(int(port_str))

        elif upper.startswith("USER "):
            user_val = line.split()[1].strip().lower()
            if user_val not in ("root", "0"):
                uses_non_root = True

        elif upper.startswith("ENV ") and re.search(
            r"(SECRET|PASSWORD|API_KEY|TOKEN)\s*=", line, re.IGNORECASE
        ):
            warnings.append("Possible hardcoded secret or token declared in Dockerfile ENV.")

    if not uses_non_root:
        warnings.append("Container runs as root (no non-root USER instruction found).")

    return {
        "base_images": base_images,
        "exposed_ports": sorted(set(exposed_ports)),
        "uses_non_root_user": uses_non_root,
        "hygiene_warnings": warnings,
    }


def _generate_starter_dockerfile(languages: list[str], frameworks: list[str]) -> str | None:
    """Auto-generates a safe, non-root starter Dockerfile when a repository does not include one."""
    fw_lower = {f.lower() for f in frameworks}

    if "fastapi" in fw_lower or "flask" in fw_lower or "Python" in languages:
        cmd = (
            '["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]'
            if "fastapi" in fw_lower
            else '["python", "app.py"]'
        )
        return (
            "FROM python:3.11-slim\n"
            "WORKDIR /app\n"
            "COPY requirements.txt .\n"
            "RUN pip install --no-cache-dir -r requirements.txt\n"
            "COPY . .\n"
            "RUN useradd -m appuser && chown -R appuser /app\n"
            "USER appuser\n"
            "EXPOSE 8000\n"
            f"CMD {cmd}\n"
        )

    if (
        "next.js" in fw_lower
        or "express" in fw_lower
        or "react" in fw_lower
        or "JavaScript" in languages
        or "TypeScript" in languages
    ):
        port = 5173 if "react" in fw_lower else 3000
        return (
            "FROM node:20-alpine\n"
            "WORKDIR /app\n"
            "COPY package*.json ./\n"
            "RUN npm ci --only=production || npm install\n"
            "COPY . .\n"
            "USER node\n"
            f"EXPOSE {port}\n"
            'CMD ["npm", "start"]\n'
        )

    return None


def _parse_pip_spec(spec: str) -> tuple[str, str]:
    """Splits a pip requirement line like 'fastapi[standard]>=0.115.0' into ('fastapi', '>=0.115.0')."""
    clean = spec.split(";")[0].split("#")[0].strip()
    if not clean or clean.startswith(("-", "git+", "http://", "https://")):
        return "", ""
    match = re.match(r"^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*(.*)$", clean)
    if not match:
        return "", ""
    return match.group(1).strip(), (match.group(2).strip() or "*")


def _parse_package_json(file_path: Path, rel_path: str) -> tuple[list[dict[str, str]], dict[str, str]]:
    deps: list[dict[str, str]] = []
    scripts: dict[str, str] = {}
    try:
        pkg = json.loads(file_path.read_text(encoding="utf-8", errors="ignore"))
    except json.JSONDecodeError:
        return deps, scripts

    if isinstance(pkg.get("scripts"), dict):
        for k, v in pkg["scripts"].items():
            if isinstance(k, str) and isinstance(v, str):
                scripts[f"{Path(rel_path).parent.as_posix()}:{k}".lstrip(".:")] = v

    for field, scope in (("dependencies", "prod"), ("devDependencies", "dev")):
        section = pkg.get(field, {})
        if isinstance(section, dict):
            for name, version in section.items():
                deps.append(
                    {
                        "name": str(name),
                        "version": str(version),
                        "ecosystem": "npm",
                        "scope": scope,
                        "source_file": rel_path,
                    }
                )
    return deps, scripts


def _parse_requirements_txt(file_path: Path, rel_path: str) -> list[dict[str, str]]:
    deps: list[dict[str, str]] = []
    scope = "dev" if "dev" in file_path.name.lower() else "prod"
    for line in file_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        name, version = _parse_pip_spec(line)
        if name:
            deps.append(
                {
                    "name": name,
                    "version": version,
                    "ecosystem": "pip",
                    "scope": scope,
                    "source_file": rel_path,
                }
            )
    return deps


def _parse_pyproject_toml(file_path: Path, rel_path: str) -> list[dict[str, str]]:
    if tomllib is None:
        return []
    deps: list[dict[str, str]] = []
    try:
        data = tomllib.loads(file_path.read_text(encoding="utf-8", errors="ignore"))
    except Exception:
        return deps

    for spec in data.get("project", {}).get("dependencies", []):
        name, version = _parse_pip_spec(str(spec))
        if name:
            deps.append(
                {"name": name, "version": version, "ecosystem": "pip", "scope": "prod", "source_file": rel_path}
            )

    for group_specs in data.get("project", {}).get("optional-dependencies", {}).values():
        if isinstance(group_specs, list):
            for spec in group_specs:
                name, version = _parse_pip_spec(str(spec))
                if name:
                    deps.append(
                        {"name": name, "version": version, "ecosystem": "pip", "scope": "dev", "source_file": rel_path}
                    )

    poetry = data.get("tool", {}).get("poetry", {})
    for name, val in poetry.get("dependencies", {}).items():
        if name.lower() == "python":
            continue
        ver = val.get("version", "*") if isinstance(val, dict) else str(val)
        deps.append({"name": name, "version": ver, "ecosystem": "pip", "scope": "prod", "source_file": rel_path})

    return deps


def _parse_go_mod(file_path: Path, rel_path: str) -> list[dict[str, str]]:
    deps: list[dict[str, str]] = []
    in_block = False
    for raw in file_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.split("//")[0].strip()
        if not line:
            continue
        if line.startswith("require ("):
            in_block = True
            continue
        if in_block and line == ")":
            in_block = False
            continue
        if in_block or line.startswith("require "):
            clean = line.removeprefix("require ").strip()
            parts = clean.split()
            if len(parts) >= 2:
                deps.append(
                    {
                        "name": parts[0],
                        "version": parts[1],
                        "ecosystem": "go",
                        "scope": "prod",
                        "source_file": rel_path,
                    }
                )
    return deps


def _parse_pom_xml(file_path: Path, rel_path: str) -> list[dict[str, str]]:
    deps: list[dict[str, str]] = []
    try:
        root = ET.fromstring(file_path.read_text(encoding="utf-8", errors="ignore"))
    except ET.ParseError:
        return deps

    for dep in root.iter():
        if dep.tag.endswith("dependency"):
            artifact = ""
            group = ""
            version = "*"
            scope = "prod"
            for child in dep:
                tag = child.tag.split("}")[-1]
                text = (child.text or "").strip()
                if tag == "artifactId":
                    artifact = text
                elif tag == "groupId":
                    group = text
                elif tag == "version" and text:
                    version = text
                elif tag == "scope" and text.lower() in ("test", "provided"):
                    scope = "dev"
            if artifact:
                full_name = f"{group}:{artifact}" if group else artifact
                deps.append(
                    {
                        "name": full_name,
                        "version": version,
                        "ecosystem": "maven",
                        "scope": scope,
                        "source_file": rel_path,
                    }
                )
    return deps


def _parse_cargo_toml(file_path: Path, rel_path: str) -> list[dict[str, str]]:
    if tomllib is None:
        return []
    deps: list[dict[str, str]] = []
    try:
        data = tomllib.loads(file_path.read_text(encoding="utf-8", errors="ignore"))
    except Exception:
        return deps

    for section, scope in (("dependencies", "prod"), ("dev-dependencies", "dev")):
        for name, val in data.get(section, {}).items():
            ver = val.get("version", "*") if isinstance(val, dict) else str(val)
            deps.append({"name": name, "version": ver, "ecosystem": "cargo", "scope": scope, "source_file": rel_path})
    return deps


def _parse_docker_compose(file_path: Path) -> list[dict[str, str]]:
    """Lightweight indentation parser for docker-compose.yml services (zero extra dependencies)."""
    services: list[dict[str, str]] = []
    lines = file_path.read_text(encoding="utf-8", errors="ignore").splitlines()
    in_services = False
    service_indent: int | None = None
    current: dict[str, str] | None = None

    for raw in lines:
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            continue
        indent = len(raw) - len(raw.lstrip(" "))

        if indent == 0:
            if stripped == "services:":
                in_services = True
                service_indent = None
            else:
                in_services = False
                current = None
            continue

        if not in_services:
            continue

        if service_indent is None and stripped.endswith(":"):
            service_indent = indent

        if indent == service_indent and stripped.endswith(":"):
            svc_name = stripped[:-1].strip()
            current = {"name": svc_name, "image": "build-local", "source": file_path.name}
            services.append(current)
        elif current and stripped.startswith("image:"):
            current["image"] = stripped.split(":", 1)[1].strip().strip("'\"")

    return services


def _extract_env_vars_from_dotenv(content: str) -> set[str]:
    """Extracts ONLY variable names from .env/.env.example files—never stores secret values."""
    keys: set[str] = set()
    for line in content.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        m = re.match(r"^(?:export\s+)?([A-Z][A-Z0-9_]{1,60})\s*=", stripped)
        if m:
            keys.add(m.group(1))
    return keys


def _scan_source_file(content: str, rel_path: str, ext: str) -> tuple[list[dict[str, Any]], set[str], set[str]]:
    """Statically extracts HTTP routes, referenced env var keys, and external outbound domains."""
    routes: list[dict[str, Any]] = []
    env_keys: set[str] = set()
    domains: set[str] = set()

    # 1. Env var references (keys only)
    for m in re.finditer(r"os\.getenv\(\s*['\"]([A-Z][A-Z0-9_]{1,60})['\"]", content):
        env_keys.add(m.group(1))
    for m in re.finditer(r"os\.environ(?:\.get)?[\(\[]\s*['\"]([A-Z][A-Z0-9_]{1,60})['\"]", content):
        env_keys.add(m.group(1))
    for m in re.finditer(r"(?:process\.env|import\.meta\.env)\.([A-Z][A-Z0-9_]{1,60})", content):
        env_keys.add(m.group(1))

    # 2. Outbound external domains
    for m in re.finditer(r"https?://([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})(?:[:/\s'\"`]|$)", content):
        host = m.group(1).lower().rstrip(".")
        if host not in NOISE_DOMAINS and not host.endswith(".local") and not host.endswith(".example"):
            domains.add(host)

    # 3. Static HTTP route extraction
    if ext == ".py":
        prefix_match = re.search(r"APIRouter\([^)]*prefix\s*=\s*['\"]([^'\"]+)['\"]", content)
        prefix = prefix_match.group(1).rstrip("/") if prefix_match else ""

        for m in re.finditer(
            r"@(?:app|router|[a-zA-Z0-9_]+)\.(get|post|put|patch|delete|options|head)\(\s*['\"]([^'\"]*)['\"]",
            content,
        ):
            line_no = content.count("\n", 0, m.start()) + 1
            raw_path = m.group(2)
            full_path = f"{prefix}/{raw_path.lstrip('/')}".rstrip("/") or "/"
            routes.append(
                {
                    "method": m.group(1).upper(),
                    "path": full_path,
                    "file": rel_path,
                    "line": line_no,
                }
            )

        for m in re.finditer(
            r"@(?:app|bp|[a-zA-Z0-9_]+)\.route\(\s*['\"]([^'\"]+)['\"]([^)]*)\)",
            content,
        ):
            line_no = content.count("\n", 0, m.start()) + 1
            methods = re.findall(r"['\"](GET|POST|PUT|PATCH|DELETE)['\"]", m.group(2), re.IGNORECASE)
            for method in (methods or ["GET"]):
                routes.append(
                    {
                        "method": method.upper(),
                        "path": m.group(1),
                        "file": rel_path,
                        "line": line_no,
                    }
                )

    elif ext in (".js", ".ts", ".mjs", ".cjs"):
        for m in re.finditer(
            r"\b(?:app|router)\.(get|post|put|patch|delete)\(\s*['\"`]([^'\"`]+)['\"`]",
            content,
        ):
            line_no = content.count("\n", 0, m.start()) + 1
            routes.append(
                {
                    "method": m.group(1).upper(),
                    "path": m.group(2),
                    "file": rel_path,
                    "line": line_no,
                }
            )

        # Next.js App Router API route handlers
        if rel_path.endswith(("/route.ts", "/route.js")) and "/api/" in f"/{rel_path}":
            api_part = "/" + rel_path.split("app/", 1)[-1].rsplit("/route.", 1)[0]
            for m in re.finditer(r"export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b", content):
                line_no = content.count("\n", 0, m.start()) + 1
                routes.append({"method": m.group(1), "path": api_part, "file": rel_path, "line": line_no})

    return routes, env_keys, domains


def analyze_directory(root_dir: Path) -> dict[str, Any]:
    """Walks a source tree (without executing any code) to produce a full Application Blueprint."""
    lang_counts: dict[str, int] = {}
    frameworks: set[str] = set()
    all_dependencies: list[dict[str, str]] = []
    seen_dep_keys: set[tuple[str, str, str]] = set()
    npm_scripts: dict[str, str] = {}

    external_categories: dict[str, set[str]] = {k: set() for k in EXTERNAL_SERVICE_RULES}
    compose_services: list[dict[str, str]] = []
    outbound_domains: set[str] = set()

    env_vars: set[str] = set()
    exposed_env_files: list[str] = []
    entrypoints: list[str] = []
    ci_cd_files: list[str] = []
    modules_map: dict[str, dict[str, Any]] = {}
    static_routes: list[dict[str, Any]] = []

    api_specs: list[str] = []
    existing_tests: list[str] = []
    dockerfiles: list[str] = []
    has_compose = False
    total_files = 0

    def _register_module(rel_path: str, manifest_type: str) -> None:
        parent = Path(rel_path).parent.as_posix()
        mod_key = "root" if parent in ("", ".") else parent
        entry = modules_map.setdefault(mod_key, {"path": mod_key, "manifests": [], "ecosystems": []})
        if manifest_type not in entry["manifests"]:
            entry["manifests"].append(manifest_type)

    def _add_dependencies(items: list[dict[str, str]]) -> None:
        for item in items:
            key = (item["ecosystem"], item["name"].lower(), item["source_file"])
            if key in seen_dep_keys:
                continue
            seen_dep_keys.add(key)
            all_dependencies.append(item)

            pkg_low = item["name"].lower()
            short_name = pkg_low.split(":")[-1]  # handles maven group:artifact
            if pkg_low in FRAMEWORK_MAP:
                frameworks.add(FRAMEWORK_MAP[pkg_low])
            elif short_name in FRAMEWORK_MAP:
                frameworks.add(FRAMEWORK_MAP[short_name])

            for category, rules in EXTERNAL_SERVICE_RULES.items():
                if pkg_low in rules:
                    external_categories[category].add(rules[pkg_low])
                elif short_name in rules:
                    external_categories[category].add(rules[short_name])

            # Track ecosystem per module
            parent = Path(item["source_file"]).parent.as_posix()
            mod_key = "root" if parent in ("", ".") else parent
            if mod_key in modules_map and item["ecosystem"] not in modules_map[mod_key]["ecosystems"]:
                modules_map[mod_key]["ecosystems"].append(item["ecosystem"])

    for current_root, dirs, files in os.walk(root_dir):
        dirs[:] = sorted(d for d in dirs if d not in IGNORED_DIRS)
        rel_root = Path(current_root).relative_to(root_dir)

        for fname in sorted(files):
            total_files += 1
            file_path = Path(current_root) / fname
            rel_path = (rel_root / fname).as_posix().lstrip("./")
            lower_name = fname.lower()
            ext = file_path.suffix.lower()

            # 1. Language breakdown
            if ext in EXTENSION_LANG_MAP:
                lang = EXTENSION_LANG_MAP[ext]
                lang_counts[lang] = lang_counts.get(lang, 0) + 1

            # 2. Container & Compose files
            if lower_name == "dockerfile" or lower_name.startswith("dockerfile."):
                dockerfiles.append(rel_path)
                _register_module(rel_path, fname)
            if lower_name in ("docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"):
                has_compose = True
                compose_services.extend(_parse_docker_compose(file_path))

            # 3. CI/CD & deployment configs
            if (
                ".github/workflows/" in rel_path
                or lower_name in (".gitlab-ci.yml", "jenkinsfile", "vercel.json", "netlify.toml", "render.yaml", "fly.toml", "nginx.conf")
                or ext == ".tf"
            ):
                ci_cd_files.append(rel_path)

            # 4. API Specs
            if lower_name in ("openapi.json", "openapi.yaml", "swagger.json", "swagger.yaml", "schema.graphql"):
                api_specs.append(rel_path)

            # 5. Existing tests
            if lower_name.startswith("test_") or lower_name.endswith(
                ("_test.py", ".test.ts", ".test.tsx", ".test.js", ".spec.ts", ".spec.js", "_test.go")
            ):
                existing_tests.append(rel_path)

            # 6. Entrypoints
            if lower_name in ENTRYPOINT_NAMES and len(Path(rel_path).parts) <= 3:
                entrypoints.append(rel_path)

            # 7. Environment files (keys only!)
            if lower_name == ".env" or (
                lower_name.startswith(".env.")
                and not any(s in lower_name for s in ("example", "sample", "template"))
            ):
                exposed_env_files.append(rel_path)
                env_vars.update(_extract_env_vars_from_dotenv(file_path.read_text(encoding="utf-8", errors="ignore")))
            elif lower_name.startswith(".env.") or lower_name == "env.example":
                env_vars.update(_extract_env_vars_from_dotenv(file_path.read_text(encoding="utf-8", errors="ignore")))

            # 8. Full Versioned Dependency Manifests (SBOM)
            if lower_name == "package.json":
                _register_module(rel_path, "package.json")
                deps, scripts = _parse_package_json(file_path, rel_path)
                _add_dependencies(deps)
                npm_scripts.update(scripts)
            elif lower_name == "requirements.txt" or (lower_name.startswith("requirements") and lower_name.endswith(".txt")):
                _register_module(rel_path, fname)
                _add_dependencies(_parse_requirements_txt(file_path, rel_path))
            elif lower_name == "pyproject.toml":
                _register_module(rel_path, "pyproject.toml")
                _add_dependencies(_parse_pyproject_toml(file_path, rel_path))
            elif lower_name == "go.mod":
                _register_module(rel_path, "go.mod")
                frameworks.add("Go Modules")
                _add_dependencies(_parse_go_mod(file_path, rel_path))
            elif lower_name == "pom.xml":
                _register_module(rel_path, "pom.xml")
                frameworks.add("Maven / Java")
                _add_dependencies(_parse_pom_xml(file_path, rel_path))
            elif lower_name == "cargo.toml":
                _register_module(rel_path, "Cargo.toml")
                frameworks.add("Rust Cargo")
                _add_dependencies(_parse_cargo_toml(file_path, rel_path))

            # 9. Source code deep scan (routes, env keys, external domains)
            if ext in SOURCE_SCAN_EXTENSIONS:
                try:
                    if file_path.stat().st_size <= 512 * 1024:  # Skip huge minified bundles
                        text = file_path.read_text(encoding="utf-8", errors="ignore")
                        file_routes, file_envs, file_domains = _scan_source_file(text, rel_path, ext)
                        static_routes.extend(file_routes)
                        env_vars.update(file_envs)
                        outbound_domains.update(file_domains)
                except OSError:
                    pass

    sorted_langs = [k for k, _ in sorted(lang_counts.items(), key=lambda x: x[1], reverse=True)]
    sorted_frameworks = sorted(frameworks)
    all_dependencies.sort(key=lambda d: (d["ecosystem"], d["scope"], d["name"].lower()))

    ecosystems_count: dict[str, int] = {}
    for dep in all_dependencies:
        eco = dep["ecosystem"]
        ecosystems_count[eco] = ecosystems_count.get(eco, 0) + 1

    # Deduplicate static routes
    seen_routes: set[tuple[str, str, str]] = set()
    unique_routes: list[dict[str, Any]] = []
    for r in static_routes:
        rkey = (r["method"], r["path"], r["file"])
        if rkey not in seen_routes:
            seen_routes.add(rkey)
            unique_routes.append(r)

    # Inspect first Dockerfile or auto-generate a non-root starter
    dockerfile_analysis = None
    auto_dockerfile = None
    if dockerfiles:
        first_df = root_dir / dockerfiles[0]
        dockerfile_analysis = parse_dockerfile_content(
            first_df.read_text(encoding="utf-8", errors="ignore")
        )
    else:
        auto_dockerfile = _generate_starter_dockerfile(sorted_langs, sorted_frameworks)

    # Smart test plan recommendation
    if dockerfiles or auto_dockerfile:
        recommended_plan = "full_security_qa"
        recommendation_reason = (
            "Container configuration available—ready for combined Static, Dynamic (DAST), Functional, and Load testing."
        )
    else:
        recommended_plan = "static_pulse"
        recommendation_reason = (
            "Source code detected without a runtime Dockerfile—start with Static SAST, Secret, and Dependency checks."
        )

    ai_list = sorted(external_categories["ai_and_llm"])

    return {
        "schema_version": 2,
        "total_files": total_files,
        "languages": sorted_langs,
        "language_breakdown": lang_counts,
        "frameworks": sorted_frameworks,
        # Full Versioned SBOM + backward-compatible fields
        "dependency_count": len(all_dependencies),
        "dependency_ecosystems": ecosystems_count,
        "dependencies": all_dependencies,
        "sample_dependencies": [d["name"] for d in all_dependencies[:25]],
        # External Services & Integrations
        "ai_llm_detected": len(ai_list) > 0,
        "ai_packages": ai_list,
        "external_dependencies": {
            "databases_and_storage": sorted(external_categories["databases_and_storage"]),
            "ai_and_llm": ai_list,
            "auth_and_security": sorted(external_categories["auth_and_security"]),
            "payments_and_comms": sorted(external_categories["payments_and_comms"]),
            "cloud_and_infra": sorted(external_categories["cloud_and_infra"]),
            "compose_services": compose_services,
            "outbound_domains": sorted(outbound_domains)[:40],
        },
        # Runtime & Environment Surface
        "runtime_surface": {
            "env_vars": sorted(env_vars),
            "exposed_env_files": exposed_env_files,
            "entrypoints": sorted(set(entrypoints))[:15],
            "scripts": npm_scripts,
        },
        # Architecture & Static Endpoints
        "architecture": {
            "modules": sorted(modules_map.values(), key=lambda m: m["path"]),
            "ci_cd_and_infra": sorted(set(ci_cd_files)),
            "static_routes_count": len(unique_routes),
            "static_routes": unique_routes[:100],
        },
        # Container & Tests
        "has_dockerfile": len(dockerfiles) > 0,
        "dockerfile_paths": dockerfiles,
        "has_docker_compose": has_compose,
        "dockerfile_analysis": dockerfile_analysis,
        "auto_generated_dockerfile": auto_dockerfile,
        "api_specs": api_specs,
        "existing_tests_count": len(existing_tests),
        "existing_tests_sample": existing_tests[:15],
        "recommended_plan": recommended_plan,
        "recommendation_reason": recommendation_reason,
    }


def reprofile_stored_box(existing_profile: dict[str, Any]) -> dict[str, Any]:
    """Unpacks an existing .tar.zst/.tar.xz storage box into a temp dir and runs the Deep Profiler."""
    box_info = existing_profile.get("storage_box") or {}
    box_filename = box_info.get("box_filename")
    if not box_filename:
        raise ValueError("This project does not have a stored archive box to re-analyze.")

    with tempfile.TemporaryDirectory(prefix="veridock_reprofile_", ignore_cleanup_errors=True) as tmp:
        unpacked_dir = unpack_box_to_dir(box_filename, Path(tmp))
        fresh_profile = analyze_directory(unpacked_dir)

    # Preserve original upload metadata & storage box stats
    for key in ("commit_sha", "detected_branch", "archive_filename", "storage_box"):
        if key in existing_profile:
            fresh_profile[key] = existing_profile[key]
    return fresh_profile


def profile_git_repository(repo_url: str, branch: str | None = None) -> tuple[str, dict[str, Any]]:
    """Shallow-clones a Git repository into a temporary folder, profiles it, packs a box, and cleans up."""
    clean_url = _validate_http_url(repo_url)
    inferred_name = urlparse(clean_url).path.rstrip("/").split("/")[-1].removesuffix(".git") or "git-project"

    temp_dir = Path(tempfile.mkdtemp(prefix="veridock_git_"))
    try:
        cmd = ["git", "clone", "--depth", "1"]
        if branch and branch.strip():
            if branch.strip().startswith("-"):
                raise ValueError("Invalid branch name.")
            cmd.extend(["--branch", branch.strip()])
        cmd.extend(["--", clean_url, str(temp_dir)])

        result = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        if result.returncode != 0:
            err_msg = result.stderr.strip() or "Failed to clone repository."
            raise ValueError(f"Git clone failed: {err_msg}")

        sha_proc = subprocess.run(
            ["git", "-C", str(temp_dir), "rev-parse", "--short", "HEAD"],
            capture_output=True,
            text=True,
            timeout=10,
        )
        branch_proc = subprocess.run(
            ["git", "-C", str(temp_dir), "rev-parse", "--abbrev-ref", "HEAD"],
            capture_output=True,
            text=True,
            timeout=10,
        )

        profile = analyze_directory(temp_dir)
        profile["commit_sha"] = sha_proc.stdout.strip() or "unknown"
        profile["detected_branch"] = branch_proc.stdout.strip() or (branch or "default")
        profile["storage_box"] = pack_directory_to_box(temp_dir)
        return inferred_name, profile
    finally:
        shutil.rmtree(temp_dir, onerror=_handle_remove_readonly)


def profile_zip_archive(filename: str, zip_temp_path: Path) -> tuple[str, dict[str, Any]]:
    """Extracts only clean source files from a ZIP (skipping junk & blocking Zip Slip) and packs an optimized box."""
    max_bytes = 250 * 1024 * 1024  # 250 MB raw ZIP limit
    zip_size = zip_temp_path.stat().st_size
    if zip_size > max_bytes:
        raise ValueError("ZIP file exceeds the 250 MB upload limit.")

    temp_dir = Path(tempfile.mkdtemp(prefix="veridock_zip_"))
    skipped_in_zip = 0
    total_uncompressed_bytes = 0

    try:
        with zipfile.ZipFile(zip_temp_path, "r") as zf:
            resolved_root = temp_dir.resolve()

            for member in zf.infolist():
                total_uncompressed_bytes += member.file_size
                if member.is_dir():
                    continue

                member_path = Path(member.filename)
                if (
                    any(part in STRIP_DIRS for part in member_path.parts)
                    or member_path.suffix.lower() in STRIP_EXTENSIONS
                    or member.file_size > MAX_SINGLE_FILE_BYTES
                ):
                    skipped_in_zip += 1
                    continue

                target_path = (temp_dir / member_path).resolve()
                if not target_path.is_relative_to(resolved_root):
                    raise ValueError("Unsafe ZIP archive detected (path traversal blocked).")

                target_path.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(member, "r") as src, target_path.open("wb") as dst:
                    shutil.copyfileobj(src, dst)

        profile = analyze_directory(temp_dir)
        profile["archive_filename"] = filename

        baseline_raw = max(total_uncompressed_bytes, zip_size)
        box_info = pack_directory_to_box(temp_dir, source_raw_bytes=baseline_raw)
        box_info["skipped_junk_count"] += skipped_in_zip
        profile["storage_box"] = box_info

        inferred_name = Path(filename).stem or "zip-project"
        return inferred_name, profile
    except zipfile.BadZipFile as exc:
        raise ValueError("Uploaded file is not a valid ZIP archive.") from exc
    finally:
        shutil.rmtree(temp_dir, onerror=_handle_remove_readonly)


def profile_standalone_dockerfile(filename: str, content: str) -> tuple[str, dict[str, Any]]:
    """Profiles a standalone uploaded Dockerfile and packs it into an optimized box."""
    if not content.strip():
        raise ValueError("Uploaded Dockerfile is empty.")

    analysis = parse_dockerfile_content(content)
    profile = {
        "schema_version": 2,
        "total_files": 1,
        "languages": [],
        "frameworks": ["Docker Container"],
        "dependency_count": len(analysis["base_images"]),
        "dependency_ecosystems": {"docker": len(analysis["base_images"])},
        "dependencies": [
            {
                "name": img.split(":")[0],
                "version": img.split(":")[1] if ":" in img else "latest",
                "ecosystem": "docker",
                "scope": "prod",
                "source_file": filename,
            }
            for img in analysis["base_images"]
        ],
        "sample_dependencies": analysis["base_images"],
        "ai_llm_detected": False,
        "ai_packages": [],
        "external_dependencies": {
            "databases_and_storage": [],
            "ai_and_llm": [],
            "auth_and_security": [],
            "payments_and_comms": [],
            "cloud_and_infra": [],
            "compose_services": [],
            "outbound_domains": [],
        },
        "runtime_surface": {"env_vars": [], "exposed_env_files": [], "entrypoints": [], "scripts": {}},
        "architecture": {"modules": [], "ci_cd_and_infra": [], "static_routes_count": 0, "static_routes": []},
        "has_dockerfile": True,
        "dockerfile_paths": [filename],
        "has_docker_compose": False,
        "dockerfile_analysis": analysis,
        "auto_generated_dockerfile": None,
        "api_specs": [],
        "existing_tests_count": 0,
        "existing_tests_sample": [],
        "recommended_plan": "static_pulse",
        "recommendation_reason": (
            "Standalone Dockerfile detected—recommended for Container Hygiene, Base Image CVE, and Hardening checks."
        ),
        "storage_box": pack_single_file_to_box(filename, content.encode("utf-8")),
    }
    return Path(filename).name or "Dockerfile", profile


def profile_live_url(target_url: str, openapi_url: str | None = None) -> tuple[str, dict[str, Any]]:
    """Probes a live staging URL for reachability, security headers, and OpenAPI routes."""
    clean_url = _validate_http_url(target_url)
    host_name = urlparse(clean_url).netloc

    try:
        with httpx.Client(timeout=10.0, follow_redirects=True) as client:
            resp = client.get(clean_url)
            lower_headers = {k.lower(): v for k, v in resp.headers.items()}
            present_headers = [h for h in SECURITY_HEADERS if h in lower_headers]
            missing_headers = [h for h in SECURITY_HEADERS if h not in lower_headers]

            spec_url = _validate_http_url(openapi_url) if openapi_url else f"{clean_url.rstrip('/')}/openapi.json"
            detected_routes: list[str] = []
            openapi_found = False

            try:
                spec_resp = client.get(spec_url)
                if spec_resp.status_code == 200:
                    spec_json = spec_resp.json()
                    if isinstance(spec_json, dict) and "paths" in spec_json:
                        openapi_found = True
                        detected_routes = list(spec_json["paths"].keys())[:50]
            except Exception:
                pass
    except httpx.HTTPError as exc:
        raise ValueError(f"Could not reach target URL: {exc}") from exc

    profile = {
        "schema_version": 2,
        "target_url": clean_url,
        "http_status": resp.status_code,
        "server_header": lower_headers.get("server", "hidden"),
        "present_security_headers": present_headers,
        "missing_security_headers": missing_headers,
        "openapi_detected": openapi_found,
        "detected_routes_count": len(detected_routes),
        "detected_routes_sample": detected_routes,
        "has_dockerfile": False,
        "languages": [],
        "frameworks": ["Live Web / API Service"],
        "ai_llm_detected": False,
        "recommended_plan": "full_security_qa" if openapi_found else "stress_and_dast",
        "recommendation_reason": (
            "Live service + OpenAPI schema detected—ready for automated API contract fuzzing, DAST, and k6 load testing."
            if openapi_found
            else "Live service reachable—ready for OWASP ZAP passive/active probes and k6 load testing."
        ),
    }
    return host_name, profile