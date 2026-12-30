import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  AlertTriangle,
  Box,
  Cpu,
  Globe,
  Copy,
  Check,
  Sparkles,
  FileCode2,
  ShieldAlert,
  ArrowRight,
  Search,
  Database,
  KeyRound,
  Network,
  FolderTree,
  RefreshCw,
  Terminal,
} from "lucide-react";
import { projectsApi, type Project } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { StorageBoxCard } from "./StorageBoxCard";

type InspectorTab = "overview" | "libraries" | "external" | "surface";

const PLAN_LABELS: Record<string, string> = {
  full_security_qa: "Full Security & QA Audit",
  static_pulse: "Static Pulse Gate",
  stress_and_dast: "Live DAST & Load Suite",
};

const METHOD_COLORS: Record<string, string> = {
  GET: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
  POST: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]",
  PUT: "border-sky-500/35 bg-sky-500/10 text-sky-300",
  PATCH: "border-purple-500/35 bg-purple-500/10 text-purple-300",
  DELETE: "border-red-500/35 bg-red-500/10 text-red-300",
};

interface Props {
  project: Project;
  onProjectUpdated?: (updated: Project) => void;
  onProceedToStep2?: () => void;
}

export function ProfileResultView({
  project,
  onProjectUpdated,
  onProceedToStep2,
}: Props) 

export function ProfileResultView({ project, onProjectUpdated }: Props) {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState<InspectorTab>("overview");
  const [depSearch, setDepSearch] = useState("");
  const [ecoFilter, setEcoFilter] = useState("all");
  const [copiedDf, setCopiedDf] = useState(false);
  const [reprofiling, setReprofiling] = useState(false);
  const [reprofileError, setReprofileError] = useState<string | null>(null);

  const p = project.profile_data;
  const deps = p.dependencies || [];
  const ext = p.external_dependencies;
  const runtime = p.runtime_surface;
  const arch = p.architecture;

  const ecosystems = useMemo(() => {
    const keys = Object.keys(p.dependency_ecosystems || {});
    return ["all", ...keys];
  }, [p.dependency_ecosystems]);

  const filteredDeps = useMemo(() => {
    const q = depSearch.trim().toLowerCase();
    return deps.filter((d) => {
      if (ecoFilter !== "all" && d.ecosystem !== ecoFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.version.toLowerCase().includes(q) ||
        d.source_file.toLowerCase().includes(q)
      );
    });
  }, [deps, depSearch, ecoFilter]);

  const externalCount =
    (ext?.databases_and_storage.length || 0) +
    (ext?.ai_and_llm.length || 0) +
    (ext?.auth_and_security.length || 0) +
    (ext?.payments_and_comms.length || 0) +
    (ext?.cloud_and_infra.length || 0) +
    (ext?.compose_services.length || 0);

  async function handleCopyDockerfile() {
    if (!p.auto_generated_dockerfile) return;
    await navigator.clipboard.writeText(p.auto_generated_dockerfile);
    setCopiedDf(true);
    setTimeout(() => setCopiedDf(false), 2000);
  }

  async function handleReprofile() {
    if (!token) return;
    setReprofileError(null);
    setReprofiling(true);
    try {
      const updated = await projectsApi.reprofile(token, project.id);
      onProjectUpdated?.(updated);
    } catch (err) {
      setReprofileError(err instanceof Error ? err.message : "Re-profile failed");
    } finally {
      setReprofiling(false);
    }
  }

  return (
    <motion.div
      key={project.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
    >
      {/* Top Project Header */}
      <div className="rounded-xl border border-[#222227] bg-[#121215] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 uppercase text-[#F59E0B]">
                {project.input_type.replace("_", " ")}
              </span>
              {p.commit_sha && (
                <span className="text-[#A1A1AA]">
                  commit <span className="text-white">{p.commit_sha}</span>
                </span>
              )}
              {project.branch && <span className="text-[#71717A]">({project.branch})</span>}
              {p.http_status && <span className="text-emerald-400">HTTP {p.http_status}</span>}
              {p.schema_version === 2 && (
                <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                  DEEP BLUEPRINT v2
                </span>
              )}
            </div>

            <h2 className="mt-2 font-mono text-xl font-bold text-white">{project.name}</h2>
            {project.source_url && (
              <p className="mt-1 break-all font-mono text-xs text-[#71717A]">
                {project.source_url}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReprofile}
              disabled={reprofiling}
              title="Unpack stored box and re-run Deep Profiler"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2A32] bg-[#0B0B0D] px-3 py-2 font-mono text-[11px] text-[#D4D4D8] transition hover:border-[#F59E0B] hover:text-[#F59E0B] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reprofiling ? "animate-spin" : ""}`} />
              {reprofiling ? "Unpacking..." : "Re-analyze Box"}
            </button>

            <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3.5 py-2 text-right">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B]">
                Recommended
              </div>
              <div className="font-mono text-xs font-semibold text-white">
                {PLAN_LABELS[p.recommended_plan || ""] || "Custom Audit"}
              </div>
            </div>
          </div>
        </div>

        {reprofileError && (
          <div className="mt-3 rounded-md border border-red-500/35 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-300">
            {reprofileError}
          </div>
        )}

        {/* Exposed .env security warning banner */}
        {runtime && runtime.exposed_env_files.length > 0 && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 font-mono text-xs text-red-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <div>
              <strong>Real .env file included in upload:</strong>{" "}
              {runtime.exposed_env_files.join(", ")}. Only variable key names were
              indexed; remove secret files before sharing or deploying.
            </div>
          </div>
        )}

        {/* 4-Tab Breakdown Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#1E1E24] pt-4">
          <div className="flex flex-wrap gap-1.5 font-mono text-xs">
            {[
              { id: "overview" as const, label: "Overview & Box" },
              {
                id: "libraries" as const,
                label: `All Libraries (${p.dependency_count ?? 0})`,
              },
              {
                id: "external" as const,
                label: `External & Env (${externalCount + (runtime?.env_vars.length || 0)})`,
              },
              {
                id: "surface" as const,
                label: `Routes & Container (${
                  project.input_type === "live_url"
                    ? p.detected_routes_count ?? 0
                    : arch?.static_routes_count ?? 0
                })`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 transition ${
                  activeTab === tab.id
                    ? "bg-[#F59E0B] font-semibold text-[#0B0B0D]"
                    : "border border-[#24242C] bg-[#0B0B0D] text-[#A1A1AA] hover:border-[#F59E0B]/50 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled
            className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#F59E0B] opacity-85"
          >
            Step 2: Test Plan
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* TAB 1: OVERVIEW & STORAGE BOX */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {p.storage_box && <StorageBoxCard box={p.storage_box} />}

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Languages & Frameworks */}
            <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                <Cpu className="h-4 w-4 text-[#F59E0B]" />
                Technology Stack
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#71717A]">
                    Languages ({p.total_files ?? 0} files scanned)
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {p.languages?.length ? (
                      p.languages.map((lang) => (
                        <span
                          key={lang}
                          className="rounded-md border border-[#2A2A32] bg-[#18181D] px-2.5 py-1 font-mono text-xs text-[#E4E4E7]"
                        >
                          {lang}
                          {p.language_breakdown?.[lang]
                            ? ` (${p.language_breakdown[lang]})`
                            : ""}
                        </span>
                      ))
                    ) : (
                      <span className="font-mono text-xs text-[#71717A]">None detected</span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase text-[#71717A]">
                    Frameworks &amp; Tooling
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {p.frameworks?.length ? (
                      p.frameworks.map((fw) => (
                        <span
                          key={fw}
                          className="rounded-md border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2.5 py-1 font-mono text-xs text-[#FCD34D]"
                        >
                          {fw}
                        </span>
                      ))
                    ) : (
                      <span className="font-mono text-xs text-[#71717A]">None identified</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Project Architecture & Sub-Modules */}
            <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                <FolderTree className="h-4 w-4 text-[#F59E0B]" />
                Modules &amp; Project Layout
              </div>

              {arch && arch.modules.length > 0 ? (
                <div className="mt-4 space-y-2.5">
                  {arch.modules.map((m) => (
                    <div
                      key={m.path}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#202027] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-xs"
                    >
                      <span className="font-semibold text-white">{m.path}/</span>
                      <div className="flex flex-wrap gap-1.5">
                        {m.manifests.map((mf) => (
                          <span
                            key={mf}
                            className="rounded border border-[#2B2B34] bg-[#15151A] px-2 py-0.5 text-[10px] text-[#A1A1AA]"
                          >
                            {mf}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#71717A]">
                  {p.schema_version === 2
                    ? "Single-unit project layout."
                    : "Click 'Re-analyze Box' above to generate the deep module & library breakdown."}
                </p>
              )}

              {arch && arch.ci_cd_and_infra.length > 0 && (
                <div className="mt-4 border-t border-[#1E1E24] pt-3">
                  <div className="font-mono text-[10px] uppercase text-[#71717A]">
                    CI/CD &amp; Deployment Configs
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {arch.ci_cd_and_infra.map((f) => (
                      <span
                        key={f}
                        className="rounded border border-[#26262F] bg-[#0B0B0D] px-2 py-0.5 font-mono text-[11px] text-[#D4D4D8]"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ALL VERSIONED LIBRARIES (FULL SBOM) */}
      {activeTab === "libraries" && (
        <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
              <FileCode2 className="h-4 w-4 text-[#F59E0B]" />
              Complete Versioned Dependency Manifest ({filteredDeps.length} shown)
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#71717A]" />
              <input
                type="text"
                value={depSearch}
                onChange={(e) => setDepSearch(e.target.value)}
                placeholder="Filter library, version, file..."
                className="w-full rounded-md border border-[#27272F] bg-[#0B0B0D] py-1.5 pl-8 pr-3 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
              />
            </div>
          </div>

          {ecosystems.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[11px]">
              {ecosystems.map((eco) => (
                <button
                  key={eco}
                  type="button"
                  onClick={() => setEcoFilter(eco)}
                  className={`rounded px-2.5 py-1 uppercase transition ${
                    ecoFilter === eco
                      ? "bg-[#F59E0B] font-semibold text-[#0B0B0D]"
                      : "border border-[#26262F] bg-[#0B0B0D] text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  {eco}
                  {eco !== "all" && p.dependency_ecosystems?.[eco]
                    ? ` (${p.dependency_ecosystems[eco]})`
                    : ""}
                </button>
              ))}
            </div>
          )}

          {deps.length === 0 ? (
            <p className="mt-6 text-center font-mono text-xs text-[#71717A]">
              {p.schema_version === 2
                ? "No dependency manifests found in this project."
                : "Older profile format—click 'Re-analyze Box' above to extract all versioned libraries."}
            </p>
          ) : (
            <div className="mt-4 max-h-[380px] overflow-auto rounded-lg border border-[#1E1E24]">
              <table className="w-full text-left font-mono text-xs">
                <thead className="sticky top-0 border-b border-[#1E1E24] bg-[#16161B] text-[10px] uppercase text-[#71717A]">
                  <tr>
                    <th className="px-3.5 py-2.5">Package</th>
                    <th className="px-3.5 py-2.5">Version</th>
                    <th className="px-3.5 py-2.5">Ecosystem</th>
                    <th className="px-3.5 py-2.5">Scope</th>
                    <th className="px-3.5 py-2.5">Manifest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C1C22] bg-[#0B0B0D]">
                  {filteredDeps.map((d, idx) => (
                    <tr key={`${d.ecosystem}-${d.name}-${idx}`} className="hover:bg-[#141419]">
                      <td className="px-3.5 py-2 font-medium text-white">{d.name}</td>
                      <td className="px-3.5 py-2 text-[#FCD34D]">{d.version}</td>
                      <td className="px-3.5 py-2 uppercase text-[#A1A1AA]">{d.ecosystem}</td>
                      <td className="px-3.5 py-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] uppercase ${
                            d.scope === "prod"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-[#22222A] text-[#A1A1AA]"
                          }`}
                        >
                          {d.scope}
                        </span>
                      </td>
                      <td className="px-3.5 py-2 text-[#71717A]">{d.source_file}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: EXTERNAL SERVICES, DOMAINS & ENV VARS */}
      {activeTab === "external" && (
        <div className="space-y-5">
          {/* Categorized External Services */}
          <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
              <Database className="h-4 w-4 text-[#F59E0B]" />
              External Integrations &amp; Services
            </div>

            {ext ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {[
                  { label: "Databases & Storage", items: ext.databases_and_storage },
                  { label: "AI & ML Providers", items: ext.ai_and_llm },
                  { label: "Auth & Security", items: ext.auth_and_security },
                  { label: "Payments & Comms", items: ext.payments_and_comms },
                  { label: "Cloud, Queues & HTTP", items: ext.cloud_and_infra },
                ].map((group) => (
                  <div
                    key={group.label}
                    className="rounded-lg border border-[#202027] bg-[#0B0B0D] p-3.5"
                  >
                    <div className="font-mono text-[10px] uppercase text-[#F59E0B]">
                      {group.label}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {group.items.length > 0 ? (
                        group.items.map((item) => (
                          <span
                            key={item}
                            className="rounded border border-[#2A2A32] bg-[#16161B] px-2 py-0.5 font-mono text-[11px] text-[#E4E4E7]"
                          >
                            {item}
                          </span>
                        ))
                      ) : (
                        <span className="font-mono text-[11px] text-[#52525B]">None</span>
                      )}
                    </div>
                  </div>
                ))}

                {/* Docker Compose Services */}
                <div className="rounded-lg border border-[#202027] bg-[#0B0B0D] p-3.5">
                  <div className="font-mono text-[10px] uppercase text-[#F59E0B]">
                    Docker Compose Services
                  </div>
                  <div className="mt-2 space-y-1 font-mono text-[11px]">
                    {ext.compose_services.length > 0 ? (
                      ext.compose_services.map((s) => (
                        <div key={s.name} className="text-[#E4E4E7]">
                          {s.name}{" "}
                          <span className="text-[#71717A]">({s.image})</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-[#52525B]">No compose file detected</span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-3 font-mono text-xs text-[#71717A]">
                Click &apos;Re-analyze Box&apos; above to map external services.
              </p>
            )}

            {/* Outbound External API Domains */}
            {ext && ext.outbound_domains.length > 0 && (
              <div className="mt-4 border-t border-[#1E1E24] pt-4">
                <div className="font-mono text-[10px] uppercase text-[#71717A]">
                  Outbound External Hosts Referenced in Code
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ext.outbound_domains.map((dom) => (
                    <span
                      key={dom}
                      className="rounded border border-[#26262F] bg-[#0B0B0D] px-2 py-0.5 font-mono text-[11px] text-[#FCD34D]"
                    >
                      {dom}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Environment Variables & Runtime Scripts */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                <KeyRound className="h-4 w-4 text-[#F59E0B]" />
                Required Env Variables ({runtime?.env_vars.length || 0})
              </div>
              <p className="mt-1 text-[11px] text-[#71717A]">
                Keys required for sandbox execution (values are never stored).
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {runtime && runtime.env_vars.length > 0 ? (
                  runtime.env_vars.map((v) => (
                    <span
                      key={v}
                      className="rounded border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] text-[#FCD34D]"
                    >
                      {v}
                    </span>
                  ))
                ) : (
                  <span className="font-mono text-xs text-[#52525B]">
                    No env variables detected
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                <Terminal className="h-4 w-4 text-[#F59E0B]" />
                Entrypoints &amp; Run Scripts
              </div>

              {runtime?.entrypoints && runtime.entrypoints.length > 0 && (
                <div className="mt-3">
                  <div className="font-mono text-[10px] uppercase text-[#71717A]">
                    Entrypoints
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {runtime.entrypoints.map((ep) => (
                      <span
                        key={ep}
                        className="rounded border border-[#26262F] bg-[#0B0B0D] px-2 py-0.5 font-mono text-[11px] text-white"
                      >
                        {ep}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {runtime?.scripts && Object.keys(runtime.scripts).length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-[#1E1E24] pt-3 font-mono text-[11px]">
                  {Object.entries(runtime.scripts)
                    .slice(0, 8)
                    .map(([k, v]) => (
                      <div key={k} className="truncate">
                        <span className="text-[#F59E0B]">{k}:</span>{" "}
                        <span className="text-[#A1A1AA]">{v}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ROUTES & CONTAINER / LIVE SURFACE */}
      {activeTab === "surface" && (
        <div className="space-y-5">
          {/* Statically Discovered Endpoints */}
          {project.input_type !== "live_url" && (
            <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                <Network className="h-4 w-4 text-[#F59E0B]" />
                Statically Discovered HTTP Endpoints ({arch?.static_routes_count ?? 0})
              </div>

              {arch && arch.static_routes.length > 0 ? (
                <div className="mt-4 max-h-64 space-y-1.5 overflow-y-auto font-mono text-xs">
                  {arch.static_routes.map((r, idx) => (
                    <div
                      key={`${r.method}-${r.path}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E1E24] bg-[#0B0B0D] px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            METHOD_COLORS[r.method] ||
                            "border-[#2A2A32] bg-[#18181D] text-white"
                          }`}
                        >
                          {r.method}
                        </span>
                        <span className="text-white">{r.path}</span>
                      </div>
                      <span className="text-[11px] text-[#71717A]">
                        {r.file}:{r.line}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 font-mono text-xs text-[#71717A]">
                  No HTTP routes statically matched in source files.
                </p>
              )}
            </div>
          )}

          {/* Live URL Surface OR Dockerfile */}
          {project.input_type === "live_url" ? (
            <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                <Globe className="h-4 w-4 text-[#F59E0B]" />
                Live HTTP Headers &amp; OpenAPI Surface
              </div>
              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <div className="font-mono text-[10px] uppercase text-emerald-400">
                    Present Security Headers
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {p.present_security_headers?.length ? (
                      p.present_security_headers.map((h) => (
                        <span
                          key={h}
                          className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300"
                        >
                          {h}
                        </span>
                      ))
                    ) : (
                      <span className="font-mono text-[#71717A]">None found</span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase text-red-400">
                    Missing Security Headers
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {p.missing_security_headers?.map((h) => (
                      <span
                        key={h}
                        className="rounded border border-red-500/30 bg-red-500/10 px-2 py-0.5 font-mono text-[11px] text-red-300"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                {p.detected_routes_sample && p.detected_routes_sample.length > 0 && (
                  <div className="border-t border-[#1E1E24] pt-3">
                    <div className="font-mono text-[10px] uppercase text-[#F59E0B]">
                      OpenAPI Routes ({p.detected_routes_count})
                    </div>
                    <div className="mt-2 max-h-40 space-y-1 overflow-y-auto font-mono text-[11px] text-[#D4D4D8]">
                      {p.detected_routes_sample.map((r) => (
                        <div key={r}>• {r}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                  <Box className="h-4 w-4 text-[#F59E0B]" />
                  Container &amp; Dockerfile Profile
                </div>
                {p.auto_generated_dockerfile && (
                  <button
                    onClick={handleCopyDockerfile}
                    className="inline-flex items-center gap-1 rounded border border-[#2A2A32] bg-[#18181D] px-2.5 py-1 font-mono text-[10px] text-[#F59E0B] hover:border-[#F59E0B]"
                  >
                    {copiedDf ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedDf ? "Copied" : "Copy Dockerfile"}
                  </button>
                )}
              </div>

              {p.dockerfile_analysis ? (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex flex-wrap gap-4 font-mono text-[11px]">
                    <span>
                      Base:{" "}
                      <span className="text-[#FCD34D]">
                        {p.dockerfile_analysis.base_images.join(", ") || "n/a"}
                      </span>
                    </span>
                    <span>
                      Ports:{" "}
                      <span className="text-white">
                        {p.dockerfile_analysis.exposed_ports.join(", ") || "none"}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    {p.dockerfile_analysis.uses_non_root_user ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span className="text-emerald-300">Non-root user enforced</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-4 w-4 text-[#F59E0B]" />
                        <span className="text-[#FCD34D]">
                          Runs as root (hardening recommended)
                        </span>
                      </>
                    )}
                  </div>

                  {p.dockerfile_analysis.hygiene_warnings.length > 0 && (
                    <ul className="space-y-1.5 border-t border-[#1E1E24] pt-3 text-[#A1A1AA]">
                      {p.dockerfile_analysis.hygiene_warnings.map((w, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : p.auto_generated_dockerfile ? (
                <div className="mt-3">
                  <p className="text-xs text-[#A1A1AA]">
                    No Dockerfile found—auto-generated a non-root container recipe for
                    Step 2 sandbox runs:
                  </p>
                  <pre className="mt-2.5 max-h-48 overflow-auto rounded-lg border border-[#222227] bg-[#0B0B0D] p-3 font-mono text-[11px] leading-5 text-[#E4E4E7]">
                    {p.auto_generated_dockerfile}
                  </pre>
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#71717A]">No Dockerfile detected.</p>
              )}
            </div>
          )}

          {p.ai_llm_detected && (
            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#F59E0B]">
                <Sparkles className="h-4 w-4" />
                AI / LLM Surface Flagged ({p.ai_packages?.join(", ")})
              </div>
              <p className="mt-1 text-xs text-[#E4E4E7]">
                Prompt-injection, key leakage, and output-validation checks will be
                pre-selected in Step 2.
              </p>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}