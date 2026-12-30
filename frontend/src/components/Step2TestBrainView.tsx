import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCode2,
  Layers,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  testsApi,
  type Project,
  type RecommendPlanResponse,
  type TestCatalog,
  type TestRun,
} from "../lib/api";

const PILLAR_LABELS: Record<string, string> = {
  static: "Static Security & Supply Chain",
  functional: "Functional & Automated QA",
  dynamic: "Dynamic & Input Fuzzing",
  non_functional: "Code Quality & Load Stress",
};

const SEVERITY_STYLES: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/15 text-red-300",
  high: "border-orange-500/40 bg-orange-500/15 text-orange-300",
  medium: "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FCD34D]",
  low: "border-sky-500/35 bg-sky-500/10 text-sky-300",
};

const SAMPLE_PROMPTS = [
  "I want to recheck my app and check my functions are working properly",
  "Run a full security audit for SQL injection, leaked secrets, and auth guards",
  "Generate API contract tests, fuzz vectors, and a k6 load test script",
];

interface Props {
  project: Project;
  projects: Project[];
  onSelectProject: (p: Project) => void;
  onBackToStep1: () => void;
}

export function Step2TestBrainView({
  project,
  projects,
  onSelectProject,
  onBackToStep1,
}: Props) {
  const { token } = useAuth();

  const [catalog, setCatalog] = useState<TestCatalog | null>(null);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [activeRun, setActiveRun] = useState<TestRun | null>(null);
  const [activeSuiteIdx, setActiveSuiteIdx] = useState(0);

  const [prompt, setPrompt] = useState("");
  const [presetId, setPresetId] = useState("full_security_qa");
  const [selectedModules, setSelectedModules] = useState<string[]>([
    "sast_code_scan",
    "secret_leak_scan",
    "unit_function_tests",
    "api_endpoint_tests",
    "code_quality_complexity",
  ]);
  const [recommendation, setRecommendation] = useState<RecommendPlanResponse | null>(null);

  const [recommending, setRecommending] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!token) return;
      setError(null);
      try {
        const [cat, projectRuns] = await Promise.all([
          testsApi.catalog(token),
          testsApi.listProjectRuns(token, project.id),
        ]);
        setCatalog(cat);
        setRuns(projectRuns);
        setActiveRun(projectRuns[0] ?? null);
        setActiveSuiteIdx(0);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load Step 2 catalog");
      }
    }
    load();
  }, [token, project.id]);

  async function handleRecommend(e?: FormEvent, overridePrompt?: string) {
    if (e) e.preventDefault();
    const text = (overridePrompt ?? prompt).trim();
    if (!token || text.length < 3) {
      setError("Describe what you want to test (at least 3 characters).");
      return;
    }

    setError(null);
    setRecommending(true);
    try {
      const rec = await testsApi.recommend(token, {
        project_id: project.id,
        prompt: text,
      });
      setRecommendation(rec);
      setPresetId(rec.recommended_preset);
      setSelectedModules(rec.selected_modules);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Prompt analysis failed");
    } finally {
      setRecommending(false);
    }
  }

  function handleSelectPackage(pkgId: string, modules: string[]) {
    setPresetId(pkgId);
    setSelectedModules(modules);
  }

  function toggleModule(modId: string) {
    setPresetId("custom");
    setSelectedModules((prev) =>
      prev.includes(modId) ? prev.filter((id) => id !== modId) : [...prev, modId]
    );
  }

  async function handleGenerateOrRun(autoExecute: boolean) {
    if (!token) return;
    if (selectedModules.length === 0) {
      setError("Select at least one testing module first.");
      return;
    }

    setError(null);
    if (autoExecute) setExecuting(true);
    else setGenerating(true);

    try {
      const created = await testsApi.createRun(token, {
        project_id: project.id,
        prompt: prompt.trim() || undefined,
        preset_id: presetId,
        selected_modules: selectedModules,
        plan_reasoning: recommendation
          ? {
              intent_tags: recommendation.intent_tags,
              reasoning: recommendation.reasoning,
              ai_powered: recommendation.ai_powered,
            }
          : {},
        auto_execute: autoExecute,
      });

      setRuns((prev) => [created, ...prev]);
      setActiveRun(created);
      setActiveSuiteIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create test run");
    } finally {
      setGenerating(false);
      setExecuting(false);
    }
  }

  async function handleExecuteExisting(runId: number) {
    if (!token) return;
    setError(null);
    setExecuting(true);
    try {
      const updated = await testsApi.executeRun(token, runId);
      setRuns((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setActiveRun(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Execution failed");
    } finally {
      setExecuting(false);
    }
  }

  async function handleCopyCode(suiteId: string, code: string) {
    await navigator.clipboard.writeText(code);
    setCopiedId(suiteId);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function handleDownloadCode(filename: string, code: string) {
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.split("/").pop() || "veridock_test.py";
    a.click();
    URL.revokeObjectURL(url);
  }

  const groupedModules = (catalog?.modules || []).reduce<Record<string, typeof catalog.modules>>(
    (acc, mod) => {
      if (!acc[mod.pillar]) acc[mod.pillar] = [];
      acc[mod.pillar].push(mod);
      return acc;
    },
    {}
  );

  const activeSuites = activeRun?.generated_tests || [];
  const currentSuite = activeSuites[activeSuiteIdx] || activeSuites[0] || null;
  const execResults = activeRun?.execution_results || null;

  return (
    <div className="mt-7 space-y-6">
      {/* Target Project Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#222227] bg-[#121215] px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToStep1}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#27272F] bg-[#0B0B0D] px-3 py-1.5 font-mono text-xs text-[#D4D4D8] transition hover:border-[#F59E0B] hover:text-[#F59E0B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Step 1 Blueprint
          </button>

          <div className="font-mono text-xs">
            <span className="text-[#71717A]">Active Box: </span>
            <select
              value={project.id}
              onChange={(e) => {
                const found = projects.find((p) => p.id === Number(e.target.value));
                if (found) onSelectProject(found);
              }}
              className="ml-1 rounded border border-[#2A2A32] bg-[#0B0B0D] px-2.5 py-1 font-mono text-xs font-semibold text-white focus:border-[#F59E0B] focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.input_type})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="font-mono text-[11px] text-[#A1A1AA]">
          Stack:{" "}
          <span className="text-[#FCD34D]">
            {project.profile_data.languages?.join(", ") || project.input_type}
          </span>{" "}
          ·{" "}
          <span className="text-white">
            {project.profile_data.dependency_count ?? 0} libs
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 font-mono text-xs text-red-300">
          {error}
        </div>
      )}

      {/* 1. NATURAL-LANGUAGE BRAIN PROMPT BAR */}
      <section className="rounded-xl border border-[#F59E0B]/35 bg-[#121215] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-sm font-semibold text-white">
            <Brain className="h-4 w-4 text-[#F59E0B]" />
            VeriDock Test Brain — Tell Us What You Want to Check
          </div>
          <span className="font-mono text-[10px] uppercase text-[#F59E0B]">
            Prompt → Auto Plan → Auto Test Code → Execution
          </span>
        </div>

        <form onSubmit={handleRecommend} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='e.g. "I want to recheck my app and check my functions are working properly"'
            className="flex-1 rounded-lg border border-[#2A2A34] bg-[#0B0B0D] px-4 py-3 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={recommending}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F59E0B] px-5 py-3 font-mono text-xs font-semibold text-[#0B0B0D] transition hover:bg-[#FBBF24] disabled:opacity-60"
          >
            {recommending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {recommending ? "Planning..." : "Convert to Test Plan"}
          </button>
        </form>

        {/* Quick Prompt Chips */}
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setPrompt(sample);
                handleRecommend(undefined, sample);
              }}
              className="rounded-full border border-[#24242E] bg-[#0B0B0D] px-3 py-1 font-mono text-[10px] text-[#A1A1AA] transition hover:border-[#F59E0B]/60 hover:text-white"
            >
              “{sample}”
            </button>
          ))}
        </div>

        {/* Brain Reasoning Output */}
        {recommendation && (
          <div className="mt-4 rounded-lg border border-[#F59E0B]/30 bg-[#0B0B0D] p-4">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="font-semibold text-[#F59E0B]">Brain Plan Selected:</span>
              {recommendation.intent_tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] text-[#FCD34D]"
                >
                  {tag}
                </span>
              ))}
              {recommendation.ai_powered && (
                <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                  Gemini Enhanced
                </span>
              )}
            </div>
            <ul className="mt-2.5 space-y-1 text-xs text-[#D4D4D8]">
              {recommendation.reasoning.map((line, i) => (
                <li key={i}>• {line}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 2. TESTING PACKAGES + CUSTOM MODULE PICKER */}
      <section className="rounded-xl border border-[#222227] bg-[#121215] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
            <Layers className="h-4 w-4 text-[#F59E0B]" />
            Step 2A: Pick a Testing Package or Customize Modules ({selectedModules.length} selected)
          </div>
        </div>

        {/* 4 Preset Package Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(catalog?.packages || []).map((pkg) => {
            const isSelected = presetId === pkg.id;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => handleSelectPackage(pkg.id, pkg.modules)}
                className={`rounded-lg border p-4 text-left transition ${
                  isSelected
                    ? "border-[#F59E0B] bg-[#F59E0B]/10"
                    : "border-[#22222A] bg-[#0B0B0D] hover:border-[#3A3A47]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="rounded bg-[#1A1A22] px-1.5 py-0.5 text-[#F59E0B]">
                    {pkg.badge}
                  </span>
                  <span className="text-[#71717A]">{pkg.modules.length} tests</span>
                </div>
                <div className="mt-2 font-mono text-xs font-semibold text-white">
                  {pkg.name}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#A1A1AA]">
                  {pkg.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* 12 Granular Module Checkboxes by Pillar */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {Object.entries(groupedModules).map(([pillar, mods]) => (
            <div
              key={pillar}
              className="rounded-lg border border-[#1E1E26] bg-[#0B0B0D] p-4"
            >
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B]">
                {PILLAR_LABELS[pillar] || pillar}
              </div>
              <div className="mt-3 space-y-2">
                {mods.map((mod) => {
                  const checked = selectedModules.includes(mod.id);
                  return (
                    <label
                      key={mod.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-md border p-2.5 transition ${
                        checked
                          ? "border-[#F59E0B]/45 bg-[#F59E0B]/5"
                          : "border-[#1A1A21] hover:border-[#2C2C36]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModule(mod.id)}
                        className="mt-0.5 h-3.5 w-3.5 accent-[#F59E0B]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-xs text-white">
                          <span className="font-medium">{mod.name}</span>
                          <span className="text-[10px] text-[#71717A]">~{mod.estimated_sec}s</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                          {mod.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#1E1E24] pt-4">
          <button
            type="button"
            disabled={generating || executing || selectedModules.length === 0}
            onClick={() => handleGenerateOrRun(false)}
            className="inline-flex items-center gap-2 rounded-md border border-[#F59E0B]/50 bg-[#0B0B0D] px-4 py-2.5 font-mono text-xs font-semibold text-[#F59E0B] transition hover:bg-[#F59E0B]/10 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileCode2 className="h-3.5 w-3.5" />
            )}
            Generate Test Cases Only
          </button>

          <button
            type="button"
            disabled={generating || executing || selectedModules.length === 0}
            onClick={() => handleGenerateOrRun(true)}
            className="inline-flex items-center gap-2 rounded-md bg-[#F59E0B] px-5 py-2.5 font-mono text-xs font-semibold text-[#0B0B0D] transition hover:bg-[#FBBF24] disabled:opacity-50"
          >
            {executing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Generate Tests &amp; Execute on Box
          </button>
        </div>
      </section>

      {/* 3. GENERATED TEST CASES + EXECUTION RESULTS */}
      {activeRun && (
        <section className="space-y-6">
          {/* Run History Switcher */}
          {runs.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="inline-flex items-center gap-1 text-[#71717A]">
                <Clock className="h-3.5 w-3.5" /> Run History:
              </span>
              {runs.slice(0, 6).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setActiveRun(r);
                    setActiveSuiteIdx(0);
                  }}
                  className={`rounded border px-2.5 py-1 text-[11px] transition ${
                    activeRun.id === r.id
                      ? "border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]"
                      : "border-[#23232B] bg-[#121215] text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  Run #{r.id}
                  {r.strength_score !== null ? ` · ${r.strength_score}/100` : " · Draft"}
                </button>
              ))}
            </div>
          )}

          {/* Automated Generated Test Suites Viewer */}
          <div className="rounded-xl border border-[#222227] bg-[#121215] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                <FileCode2 className="h-4 w-4 text-[#F59E0B]" />
                Auto-Generated Test Suites — Run #{activeRun.id} ({activeSuites.length} file
                {activeSuites.length === 1 ? "" : "s"})
              </div>

              {activeRun.status !== "completed" && (
                <button
                  type="button"
                  disabled={executing}
                  onClick={() => handleExecuteExisting(activeRun.id)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#F59E0B] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#0B0B0D] hover:bg-[#FBBF24] disabled:opacity-50"
                >
                  {executing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  Execute This Run Now
                </button>
              )}
            </div>

            {activeSuites.length === 0 ? (
              <p className="mt-3 font-mono text-xs text-[#71717A]">
                Selected modules are static/probe scanners (no code test files requested for this run).
              </p>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap gap-2">
                  {activeSuites.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSuiteIdx(idx)}
                      className={`rounded-md px-3 py-1.5 font-mono text-xs transition ${
                        idx === activeSuiteIdx
                          ? "bg-[#F59E0B] font-semibold text-[#0B0B0D]"
                          : "border border-[#26262F] bg-[#0B0B0D] text-[#A1A1AA] hover:text-white"
                      }`}
                    >
                      {s.filename.split("/").pop()} ({s.framework})
                    </button>
                  ))}
                </div>

                {currentSuite && (
                  <div className="mt-4 overflow-hidden rounded-lg border border-[#22222A] bg-[#0B0B0D]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1D1D24] bg-[#141419] px-4 py-2.5 font-mono text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="text-white">{currentSuite.filename}</span>
                        {currentSuite.syntax_valid && (
                          <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                            Syntax Verified
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(currentSuite.id, currentSuite.code)}
                          className="inline-flex items-center gap-1 rounded border border-[#2A2A34] px-2.5 py-1 text-[10px] text-[#E4E4E7] hover:border-[#F59E0B] hover:text-[#F59E0B]"
                        >
                          {copiedId === currentSuite.id ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {copiedId === currentSuite.id ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadCode(currentSuite.filename, currentSuite.code)
                          }
                          className="inline-flex items-center gap-1 rounded border border-[#2A2A34] px-2.5 py-1 text-[10px] text-[#F59E0B] hover:border-[#F59E0B]"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </button>
                      </div>
                    </div>
                    <pre className="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#E4E4E7]">
                      {currentSuite.code}
                    </pre>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Execution Results & Score Panel */}
          {execResults && (
            <div className="space-y-5">
              {/* Score Cards */}
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#121215] p-5">
                  <div className="font-mono text-[10px] uppercase text-[#F59E0B]">
                    Composite Strength
                  </div>
                  <div className="mt-1 font-mono text-3xl font-bold text-white">
                    {execResults.overall_score}
                    <span className="text-sm font-normal text-[#71717A]">/100</span>
                  </div>
                </div>
                <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
                  <div className="font-mono text-[10px] uppercase text-[#71717A]">
                    Security Pillar
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {execResults.pillar_scores.security}/100
                  </div>
                </div>
                <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
                  <div className="font-mono text-[10px] uppercase text-[#71717A]">
                    Functional Pillar
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {execResults.pillar_scores.functional}/100
                  </div>
                </div>
                <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
                  <div className="font-mono text-[10px] uppercase text-[#71717A]">
                    Findings (Broken)
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-red-400">
                    {execResults.counts.broken}
                  </div>
                </div>
              </div>

              {/* Strong & Working Checks */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Strong ({execResults.strong.length})
                  </div>
                  <ul className="mt-3 space-y-2 text-xs text-[#D4D4D8]">
                    {execResults.strong.length > 0 ? (
                      execResults.strong.map((s, i) => <li key={i}>• {s.title}</li>)
                    ) : (
                      <li className="text-[#71717A]">No strong passes recorded yet.</li>
                    )}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#F59E0B]">
                    <Sparkles className="h-4 w-4" />
                    Working &amp; Verified ({execResults.working.length})
                  </div>
                  <ul className="mt-3 space-y-2 text-xs text-[#D4D4D8]">
                    {execResults.working.length > 0 ? (
                      execResults.working.map((w, i) => <li key={i}>• {w.title}</li>)
                    ) : (
                      <li className="text-[#71717A]">No functional checks run.</li>
                    )}
                  </ul>
                </div>
              </div>

              {/* Broken / Findings List */}
              {execResults.broken.length > 0 && (
                <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold text-red-400">
                    <ShieldAlert className="h-4 w-4" />
                    Issues &amp; Recommended Fixes ({execResults.broken.length})
                  </div>
                  <div className="mt-4 space-y-3">
                    {execResults.broken.map((f, idx) => (
                      <div
                        key={`${f.rule_id}-${idx}`}
                        className="rounded-lg border border-[#22222A] bg-[#0B0B0D] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded border px-2 py-0.5 uppercase ${
                                SEVERITY_STYLES[f.severity] ||
                                "border-[#2A2A32] bg-[#18181D] text-white"
                              }`}
                            >
                              {f.severity}
                            </span>
                            <span className="font-semibold text-white">{f.title}</span>
                          </div>
                          <span className="text-[#71717A]">
                            {f.rule_id} · {f.cwe}
                          </span>
                        </div>
                        <div className="mt-2 font-mono text-[11px] text-[#FCD34D]">
                          {f.location}
                        </div>
                        {f.snippet && (
                          <pre className="mt-2 overflow-x-auto rounded bg-[#141418] px-3 py-2 font-mono text-[11px] text-[#A1A1AA]">
                            {f.snippet}
                          </pre>
                        )}
                        <p className="mt-2 text-xs text-emerald-300">
                          Fix: {f.remediation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Execution Console Logs */}
              <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                  <Terminal className="h-4 w-4 text-[#F59E0B]" />
                  Execution Console Log
                </div>
                <pre className="mt-3 max-h-52 overflow-auto rounded-lg border border-[#1E1E24] bg-[#0B0B0D] p-3 font-mono text-[11px] leading-5 text-[#A1A1AA]">
                  {execResults.execution_logs.join("\n")}
                </pre>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}