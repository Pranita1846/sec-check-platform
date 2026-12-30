import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Code2,
  ArrowRight,
  ShieldCheck,
  Terminal,
  Cpu,
  Activity,
  Lock,
  Layers,
  GitBranch,
  Box,
  CheckCircle2,
  AlertTriangle,
  Zap,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { AuditCodeWindow } from "../components/AuditCodeWindow";
import { StrengthTrendChart } from "../components/StrengthTrendChart";

const AUDIT_TRACKS = [
  {
    icon: Lock,
    title: "Static & Supply Chain",
    desc: "Scans source code, Git commit history, lockfiles, and Dockerfiles for code flaws, exposed keys, and risky base images.",
    tag: "Semgrep · Gitleaks · Trivy",
  },
  {
    icon: Cpu,
    title: "Automated Functional QA",
    desc: "Profiles API specs and routes to generate runnable unit, stateful fuzzing, and browser E2E test suites with syntax checks.",
    tag: "Schemathesis · Playwright · Pytest",
  },
  {
    icon: ShieldCheck,
    title: "Dynamic Security (DAST)",
    desc: "Boots your container inside an egress-blocked sandbox and probes live endpoints for OWASP Top 10 vulnerabilities.",
    tag: "OWASP ZAP · Nuclei",
  },
  {
    icon: Activity,
    title: "Load & Resilience",
    desc: "Drives concurrent virtual users to measure P95 latency, error rates, memory ceilings, and container crash recovery.",
    tag: "k6 Load · Container Telemetry",
  },
];

const TOOLCHAIN = [
  "Semgrep",
  "Trivy",
  "Gitleaks",
  "OWASP ZAP",
  "Nuclei",
  "Schemathesis",
  "Playwright",
  "k6 Load",
  "Docker",
  "FastAPI",
  "PostgreSQL",
  "Supabase",
];

const SAMPLE_VIEWS = [
  {
    id: "profile",
    category: "Stage 01 · Input & Profiling",
    title: "Auto Stack Profiler",
    desc: "Maps languages, exposed ports, SBOM packages, and auto-generates missing Dockerfiles before tests run.",
    tags: ["Git URL", "ZIP", "Dockerfile"],
    accentText: "18 routes mapped · Python + React",
    proof: `{
  "input": "github.com/acme/orders-api",
  "commit": "a9c41e",
  "stack": ["Python 3.11", "FastAPI", "PostgreSQL"],
  "dockerfile_detected": true,
  "exposed_ports": [8000],
  "recommended_preset": "Full Security & QA Audit"
}`,
  },
  {
    id: "strong",
    category: "Stage 03 · Passed Controls",
    title: "What's Strong Scorecard",
    desc: "Gives explicit credit for verified hardening practices—non-root containers, clean Git history, and fast P95 response times.",
    tags: ["Non-Root", "0 Secrets", "P95 142ms"],
    accentText: "14 verified controls passed",
    proof: `+ [PASS] Dockerfile enforces non-root user (UID 1001)
+ [PASS] 0 secrets or tokens across 84 Git commits (Gitleaks)
+ [PASS] 0 Critical OS package CVEs in base image (Trivy)
+ [PASS] API handled 50 concurrent VUs with 0.0% timeouts (k6)`,
  },
  {
    id: "broken",
    category: "Stage 03 · Confirmed Bugs",
    title: "Proof-Backed Findings",
    desc: "Cross-checks static warnings against live sandbox exploits so you only see confirmed bugs with reproducible commands.",
    tags: ["CWE-89", "SAST + DAST", "Repro Curl"],
    accentText: "1 critical · confirmed exploitable",
    proof: `! [CRITICAL] CWE-89 SQL Injection
  Location: app/routers/orders.py : line 47
  Verified by: Semgrep + OWASP ZAP

  Reproduce:
  $ curl -s "http://sandbox:8000/api/orders?q=1'%20OR%201=1--"
  <- HTTP 200 (returned unauthorized tenant rows)`,
  },
  {
    id: "patch",
    category: "Stage 03 · Remediation",
    title: "Verified Fix Diffs",
    desc: "Generates focused code patches paired with a targeted regression retest that confirms your Strength Score rises.",
    tags: ["Patch Diff", "1-Click Retest", "+18 Score"],
    accentText: "Score jumped 78 -> 96",
    proof: `--- a/app/routers/orders.py
+++ b/app/routers/orders.py
@@ -46,2 +46,2 @@
- query = f"SELECT * FROM orders WHERE code = '{q}'"
- return db.execute(text(query)).fetchall()
+ query = text("SELECT * FROM orders WHERE code = :code")
+ return db.execute(query, {"code": q}).fetchall()`,
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedSample, setSelectedSample] = useState<
    (typeof SAMPLE_VIEWS)[number] | null
  >(null);
  const [quickRepo, setQuickRepo] = useState("");

  function handleQuickStart(e: FormEvent) {
    e.preventDefault();
    if (user) {
      navigate("/dashboard", { state: { repoUrl: quickRepo } });
    } else {
      navigate("/register", { state: { repoUrl: quickRepo } });
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F5]">
      {/* CLEAN TOP NAVBAR (Matches obsidian + amber reference) */}
      <header className="sticky top-0 z-40 border-b border-[#1D1D22] bg-[#0B0B0D]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <Code2 className="h-5 w-5 text-[#F59E0B]" />
            <div>
              <div className="font-mono text-sm font-semibold leading-none text-white">
                VeriDock
              </div>
              <div className="mt-0.5 text-[10px] text-[#71717A]">
                Security &amp; QA Engine
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-[#A1A1AA] md:flex">
            <a
              href="#overview"
              className="border-b border-[#F59E0B] pb-0.5 text-[#F59E0B]"
            >
              Overview
            </a>
            <a href="#tracks" className="transition hover:text-white">
              Testing Tracks
            </a>
            <a href="#reports" className="transition hover:text-white">
              Report Previews
            </a>
            <a href="#launch" className="transition hover:text-white">
              Start Audit
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-md bg-[#F59E0B] px-4 py-2 font-mono text-xs font-semibold text-[#0B0B0D] transition hover:bg-[#FBBF24]"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-xs font-medium text-[#A1A1AA] transition hover:text-white"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-md border border-[#2C2C34] bg-[#141418] px-3.5 py-2 font-mono text-xs font-medium text-[#F4F4F5] transition hover:border-[#F59E0B] hover:text-[#F59E0B]"
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        {/* HERO SECTION */}
        <section className="py-16 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-6"
            >
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#F59E0B]">
                // STATIC + DYNAMIC. AUTOMATED QA. VERIFIED FIXES.
              </div>

              <h1 className="mt-5 font-mono text-4xl font-bold leading-[1.15] tracking-tight text-white sm:text-5xl">
                Audit your code,{" "}
                <span className="text-[#F59E0B]">containers</span>, and live
                APIs.
                <span className="cursor-amber ml-1 inline-block h-10 w-[3px] translate-y-1.5 bg-[#F59E0B]" />
              </h1>

              <p className="mt-6 max-w-lg text-sm leading-relaxed text-[#A1A1AA]">
                Upload a Git repository, ZIP, or Dockerfile. VeriDock profiles
                your stack, generates tailored functional and security tests,
                executes them inside an isolated sandbox, and delivers a single
                health scorecard.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to={user ? "/dashboard" : "/register"}
                  className="inline-flex items-center gap-2 rounded-md bg-[#F59E0B] px-5 py-2.5 text-xs font-semibold text-[#0B0B0D] transition hover:bg-[#FBBF24]"
                >
                  {user ? "Open Workspace" : "Start New Audit"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <a
                  href="#reports"
                  className="inline-flex items-center gap-2 rounded-md border border-[#27272F] bg-[#141418] px-5 py-2.5 text-xs font-medium text-[#E4E4E7] transition hover:border-[#F59E0B]/60 hover:text-white"
                >
                  Inspect Sample Report
                </a>
              </div>
            </motion.div>

            {/* Right Animated Code Editor */}
            <div className="lg:col-span-6">
              <AuditCodeWindow />
            </div>
          </div>

          {/* COMPACT TELEMETRY STRIP (Matches reference strip right below hero) */}
          <div className="mt-14 grid gap-6 border-y border-[#1D1D22] py-6 lg:grid-cols-12 lg:items-center">
            <div className="flex flex-wrap gap-x-7 gap-y-2 text-xs text-[#A1A1AA] lg:col-span-5">
              <span className="flex items-center gap-2">
                <GitBranch className="h-3.5 w-3.5 text-[#F59E0B]" />
                Git · ZIP · Docker · URL
              </span>
              <span className="flex items-center gap-2">
                <Box className="h-3.5 w-3.5 text-[#F59E0B]" />
                Egress-Locked Sandbox
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-7">
              {[
                { icon: Zap, val: "3 Stages", label: "Profile -> Run -> Fix" },
                { icon: Layers, val: "4 Pillars", label: "Static to Stress Load" },
                { icon: ShieldCheck, val: "0–100", label: "Strength Index" },
                { icon: Terminal, val: "Proof", label: "Curl + Patch Diffs" },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="flex items-start gap-2.5">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                    <div>
                      <div className="font-mono text-sm font-bold text-white">
                        {stat.val}
                      </div>
                      <div className="text-[11px] text-[#71717A]">
                        {stat.label}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* OVERVIEW + ANIMATED AMBER TREND CHART (Matches About + Experience Overview split) */}
        <section id="overview" className="py-16">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Architectural Overview Card */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5 }}
              className="flex flex-col justify-between rounded-xl border border-[#222227] bg-[#121215] p-7 lg:col-span-6"
            >
              <div>
                <div className="font-mono text-[11px] uppercase tracking-widest text-[#F59E0B]">
                  // SYSTEM WORKFLOW
                </div>
                <h2 className="mt-3 font-mono text-2xl font-bold text-white">
                  One unified audit for what&apos;s strong, working, and broken.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA]">
                  Instead of juggling disconnected linters, CVE scanners, and
                  manual API scripts, VeriDock orchestrates your entire checkup
                  in three reproducible steps and tracks your score across
                  commits.
                </p>
              </div>

              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      1. Multi-Input Profiling
                    </div>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      Detects stack, API specs, and builds missing Dockerfiles.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      2. Generated Test Plans
                    </div>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      Runs syntax-verified AI tests + deterministic scanners.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 sm:col-span-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      3. Reachability-Filtered Fixes
                    </div>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      Drops noise by cross-verifying static flaws with live
                      sandbox proof and targeted retest diffs.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right Animated Trend Chart + 3 Pillar Score Tiles */}
            <div className="flex flex-col gap-4 lg:col-span-6">
              <StrengthTrendChart />

              <div className="grid grid-cols-3 gap-4">
                {[
                  { score: "35%", label: "Security Weight" },
                  { score: "30%", label: "Functional QA" },
                  { score: "35%", label: "Load & Hygiene" },
                ].map((tile) => (
                  <div
                    key={tile.label}
                    className="rounded-xl border border-[#222227] bg-[#121215] p-4"
                  >
                    <div className="font-mono text-xl font-bold text-[#F59E0B]">
                      {tile.score}
                    </div>
                    <div className="mt-1 text-[11px] text-[#A1A1AA]">
                      {tile.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* TESTING TRACKS (LEFT) + TOOLCHAIN TILES (RIGHT) (Matches Services + Tech Stack split) */}
        <section id="tracks" className="border-t border-[#1D1D22] py-20">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Left: 4 Audit Tracks */}
            <div className="lg:col-span-7">
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#F59E0B]">
                // SELECTABLE TESTING OPTIONS
              </div>
              <h2 className="mt-2 font-mono text-2xl font-bold text-white">
                What VeriDock Tests
              </h2>

              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                {AUDIT_TRACKS.map((track, idx) => {
                  const Icon = track.icon;
                  return (
                    <motion.div
                      key={track.title}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "-50px" }}
                      transition={{ duration: 0.4, delay: idx * 0.08 }}
                      className="group rounded-xl border border-[#222227] bg-[#121215] p-5 transition hover:border-[#F59E0B]/50"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2A2A32] bg-[#18181D] text-[#F59E0B]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="mt-4 font-mono text-sm font-semibold text-white">
                        {track.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                        {track.desc}
                      </p>
                      <div className="mt-4 font-mono text-[11px] text-[#F59E0B]">
                        {track.tag}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Right: Orchestrated Engines Grid */}
            <div className="lg:col-span-5">
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#F59E0B]">
                // ENGINE STACK
              </div>
              <h2 className="mt-2 font-mono text-2xl font-bold text-white">
                Tools Under the Hood
              </h2>

              <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {TOOLCHAIN.map((tool) => (
                  <div
                    key={tool}
                    className="flex items-center gap-2 rounded-lg border border-[#222227] bg-[#121215] px-3 py-3 font-mono text-xs text-[#D4D4D8] transition hover:border-[#F59E0B]/50 hover:text-white"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                    {tool}
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-lg border border-[#222227] bg-[#121215] p-4 font-mono text-xs text-[#A1A1AA]">
                <span className="text-[#F59E0B]">+ AI Synthesis Layer:</span>{" "}
                Generates missing Pytest / Playwright suites, correlates
                findings, and drafts minimal remediation patches.
              </div>
            </div>
          </div>
        </section>

        {/* INTERACTIVE REPORT PREVIEWS (Matches Selected Work 4-card dark preview row) */}
        <section id="reports" className="border-t border-[#1D1D22] py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#F59E0B]">
                // AUDIT OUTPUT ARTIFACTS
              </div>
              <h2 className="mt-2 font-mono text-2xl font-bold text-white">
                Inside Every Health Report
              </h2>
            </div>
            <span className="font-mono text-xs text-[#71717A]">
              Click any panel to inspect sample proof
            </span>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_VIEWS.map((item, idx) => (
              <motion.button
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                onClick={() => setSelectedSample(item)}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#222227] bg-[#121215] text-left transition hover:border-[#F59E0B]/60"
              >
                {/* Mini dark terminal preview header */}
                <div className="border-b border-[#1E1E24] bg-[#0D0D10] p-4 font-mono text-[10px]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#3F3F46]" />
                    <span className="h-2 w-2 rounded-full bg-[#3F3F46]" />
                    <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                  </div>
                  <div className="mt-3 truncate text-[#F59E0B]">
                    &gt; {item.accentText}
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <div className="h-1.5 w-4/5 rounded bg-[#22222A]" />
                    <div className="h-1.5 w-3/5 rounded bg-[#1B1B22]" />
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="font-mono text-[10px] text-[#F59E0B]">
                      {item.category}
                    </div>
                    <h3 className="mt-1.5 font-mono text-sm font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                      {item.desc}
                    </p>
                  </div>

                  <div className="mt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((t) => (
                        <span
                          key={t}
                          className="rounded border border-[#26262E] bg-[#17171C] px-2 py-0.5 font-mono text-[10px] text-[#A1A1AA]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#F59E0B] group-hover:underline">
                      Inspect artifact
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </section>

        {/* BOTTOM LAUNCH / REPO QUICK-START SECTION (Matches Contact split bar) */}
        <section id="launch" className="border-t border-[#1D1D22] py-20">
          <div className="grid gap-10 rounded-xl border border-[#222227] bg-[#121215] p-8 sm:p-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#F59E0B]">
                // START AN AUDIT
              </div>
              <h2 className="mt-2 font-mono text-2xl font-bold text-white">
                Ready to check your repository?
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-[#A1A1AA]">
                Paste a GitHub repository URL or create an operator account to
                profile your codebase, build a custom test plan, and track your
                Strength Score.
              </p>
            </div>

            <form onSubmit={handleQuickStart} className="space-y-4 lg:col-span-7">
              <div>
                <label
                  htmlFor="quickRepo"
                  className="block font-mono text-[11px] uppercase text-[#A1A1AA]"
                >
                  Repository URL (Optional)
                </label>
                <input
                  id="quickRepo"
                  type="text"
                  value={quickRepo}
                  onChange={(e) => setQuickRepo(e.target.value)}
                  placeholder="https://github.com/username/your-project"
                  className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-4 py-3 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#F59E0B] px-5 py-3 font-mono text-xs font-semibold text-[#0B0B0D] transition hover:bg-[#FBBF24]"
              >
                {user ? "Continue to Workspace" : "Create Account & Profile Repo"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#1D1D22] bg-[#0B0B0D]">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 px-6 py-7 font-mono text-[11px] text-[#71717A] sm:flex-row">
          <span className="flex items-center gap-2 text-[#A1A1AA]">
            <Code2 className="h-4 w-4 text-[#F59E0B]" />
            VeriDock © 2026 — Software Security &amp; QA Audit Platform
          </span>
          <span>FastAPI · Supabase · Isolated Sandbox</span>
        </div>
      </footer>

      {/* SAMPLE ARTIFACT MODAL */}
      <AnimatePresence>
        {selectedSample && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedSample(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl overflow-hidden rounded-xl border border-[#2B2B33] bg-[#121215] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#202026] px-6 py-4">
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#F59E0B]">
                    {selectedSample.category}
                  </div>
                  <h3 className="font-mono text-base font-semibold text-white">
                    {selectedSample.title}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedSample(null)}
                  className="rounded-md p-1.5 text-[#A1A1AA] hover:bg-[#1E1E24] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-6">
                <p className="text-xs leading-relaxed text-[#A1A1AA]">
                  {selectedSample.desc}
                </p>
                <pre className="mt-4 overflow-x-auto rounded-lg border border-[#222227] bg-[#0B0B0D] p-4 font-mono text-xs leading-6 text-[#E4E4E7]">
                  {selectedSample.proof}
                </pre>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}