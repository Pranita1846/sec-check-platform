import { useEffect, useState, type DragEvent, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Code2,
  GitBranch,
  FileArchive,
  Box,
  Globe,
  Trash2,
  Loader2,
  UploadCloud,
  HardDrive,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { projectsApi, type Project } from "../lib/api";
import { ProfileResultView } from "../components/ProfileResultView";
import { Step2TestBrainView } from "../components/Step2TestBrainView";
import { formatBytes } from "../components/StorageBoxCard";

type InputTab = "git" | "zip" | "dockerfile" | "live_url";

export function DashboardPage() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initialRepo =
    (location.state as { repoUrl?: string } | null)?.repoUrl || "";

  const [activeStep, setActiveStep] = useState<1 | 2>(1);
  const [activeTab, setActiveTab] = useState<InputTab>("git");
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Form states for the 4 upload methods
  const [projectName, setProjectName] = useState("");
  const [repoUrl, setRepoUrl] = useState(initialRepo);
  const [branch, setBranch] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [openapiUrl, setOpenapiUrl] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [dockerFile, setDockerFile] = useState<File | null>(null);

  useEffect(() => {
    async function loadProjects() {
      if (!token) return;
      try {
        const list = await projectsApi.list(token);
        setProjects(list);
        if (list.length > 0) setSelectedProject(list[0]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load projects");
      } finally {
        setLoadingList(false);
      }
    }
    loadProjects();
  }, [token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setSubmitting(true);

    try {
      let created: Project;

      if (activeTab === "git") {
        created = await projectsApi.profileGit(token, {
          repo_url: repoUrl,
          branch: branch || undefined,
          name: projectName || undefined,
        });
      } else if (activeTab === "live_url") {
        created = await projectsApi.profileLiveUrl(token, {
          target_url: targetUrl,
          openapi_url: openapiUrl || undefined,
          name: projectName || undefined,
        });
      } else if (activeTab === "zip") {
        if (!zipFile) throw new Error("Please select or drop a .zip archive.");
        created = await projectsApi.profileZip(token, zipFile, projectName);
      } else {
        if (!dockerFile) throw new Error("Please select or drop a Dockerfile.");
        created = await projectsApi.profileDockerfile(token, dockerFile, projectName);
      }

      setProjects((prev) => [created, ...prev]);
      setSelectedProject(created);
      setProjectName("");
      setBranch("");
      setZipFile(null);
      setDockerFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload & profiling failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(projectId: number) {
    if (!token) return;
    try {
      await projectsApi.remove(token, projectId);
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== projectId);
        if (selectedProject?.id === projectId) {
          setSelectedProject(next[0] ?? null);
          if (next.length === 0) setActiveStep(1);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete project");
    }
  }

  function handleProjectUpdated(updated: Project) {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setSelectedProject(updated);
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>, kind: "zip" | "dockerfile") {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (!dropped) return;
    if (kind === "zip") setZipFile(dropped);
    else setDockerFile(dropped);
  }
import { Link, useNavigate } from "react-router-dom";
import { Code2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/");
  }

  const tabs: { id: InputTab; label: string; icon: typeof GitBranch }[] = [
    { id: "git", label: "Git Repository", icon: GitBranch },
    { id: "zip", label: "ZIP Archive", icon: FileArchive },
    { id: "dockerfile", label: "Dockerfile", icon: Box },
    { id: "live_url", label: "Live URL", icon: Globe },
  ];

  const totalBoxBytes = projects.reduce(
    (sum, p) => sum + (p.profile_data.storage_box?.box_size_bytes || 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F5]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#1D1D22] bg-[#121215]/95 backdrop-blur-md">
  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F5]">
      <header className="border-b border-[#1D1D22] bg-[#121215]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 font-mono text-sm font-semibold text-white">
            <Code2 className="h-5 w-5 text-[#F59E0B]" />
            VeriDock
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-xs text-[#A1A1AA] sm:inline">
              {user?.full_name}
            </span>
            <span className="font-mono text-xs text-[#A1A1AA]">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-1.5 font-mono text-xs text-[#E4E4E7] transition hover:border-[#F59E0B] hover:text-[#F59E0B]"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* 3-Step Testing Pipeline Stepper */}
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { num: "01", step: 1 as const, title: "Upload & Optimized Box", enabled: true },
            {
              num: "02",
              step: 2 as const,
              title: "Test Plan & Execution",
              enabled: Boolean(selectedProject),
            },
            { num: "03", step: null, title: "Health Report & Fixes", enabled: false },
          ].map((item) => {
            const isActive = item.step === activeStep;
            return (
              <button
                key={item.num}
                type="button"
                disabled={!item.enabled}
                onClick={() => item.step && setActiveStep(item.step)}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-left font-mono text-xs transition ${
                  isActive
                    ? "border-[#F59E0B]/60 bg-[#F59E0B]/10 text-white"
                    : item.enabled
                    ? "cursor-pointer border-[#25252E] bg-[#121215] text-[#D4D4D8] hover:border-[#F59E0B]/50 hover:text-white"
                    : "cursor-not-allowed border-[#1E1E24] bg-[#121215] text-[#71717A]"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold ${
                    isActive
                      ? "bg-[#F59E0B] text-[#0B0B0D]"
                      : "bg-[#1C1C22] text-[#71717A]"
                  }`}
                >
                  {item.num}
                </span>
                <span>{item.title}</span>
              </button>
            );
          })}
        </div>

        {/* Step 2 View vs. Step 1 Workspace */}
        {activeStep === 2 && selectedProject ? (
          <Step2TestBrainView
            project={selectedProject}
            projects={projects}
            onSelectProject={setSelectedProject}
            onBackToStep1={() => setActiveStep(1)}
          />
        ) : (
          <>
            {/* Step 1 Multi-Option Upload Panel */}
            <section className="mt-7 rounded-xl border border-[#222227] bg-[#121215] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E1E24] pb-4">
                <div className="flex flex-wrap gap-2">
                  {tabs.map((t) => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(t.id);
                          setError(null);
                        }}
                        className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 font-mono text-xs transition ${
                          active
                            ? "bg-[#F59E0B] font-semibold text-[#0B0B0D]"
                            : "border border-[#26262E] bg-[#0B0B0D] text-[#A1A1AA] hover:border-[#F59E0B]/50 hover:text-white"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#A1A1AA]">
                  <HardDrive className="h-3.5 w-3.5 text-[#F59E0B]" />
                  Auto-strips junk &amp; packs into .tar.zst box
                </span>
              </div>

              {error && (
                <div className="mt-4 rounded-md border border-red-500/35 bg-red-500/10 px-4 py-2.5 font-mono text-xs text-red-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {activeTab === "git" && (
                  <div className="grid gap-4 md:grid-cols-12">
                    <div className="md:col-span-6">
                      <label className="block font-mono text-[11px] uppercase text-[#A1A1AA]">
                        Git Repository URL *
                      </label>
                      <input
                        type="url"
                        required
                        value={repoUrl}
                        onChange={(e) => setRepoUrl(e.target.value)}
                        placeholder="https://github.com/Pranita1846/sec-check-platform"
                        className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block font-mono text-[11px] uppercase text-[#A1A1AA]">
                        Branch (Optional)
                      </label>
                      <input
                        type="text"
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        placeholder="main"
                        className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block font-mono text-[11px] uppercase text-[#A1A1AA]">
                        Project Name
                      </label>
                      <input
                        type="text"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        placeholder="Auto from repo"
                        className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {(activeTab === "zip" || activeTab === "dockerfile") && (
                  <div className="grid gap-4 md:grid-cols-12">
                    <div className="md:col-span-8">
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => handleDrop(e, activeTab)}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-7 text-center transition ${
                          isDragging
                            ? "border-[#F59E0B] bg-[#F59E0B]/10"
                            : "border-[#2B2B34] bg-[#0B0B0D] hover:border-[#F59E0B]/60"
                        }`}
                      >
                        <UploadCloud className="h-6 w-6 text-[#F59E0B]" />
                        <span className="mt-2 font-mono text-xs text-white">
                          {activeTab === "zip"
                            ? zipFile
                              ? `${zipFile.name} (${formatBytes(zipFile.size)})`
                              : "Drag & drop your project .zip here, or click to browse"
                            : dockerFile
                            ? `${dockerFile.name} (${formatBytes(dockerFile.size)})`
                            : "Drag & drop your Dockerfile here, or click to browse"}
                        </span>
                        <span className="mt-1 font-mono text-[10px] text-[#71717A]">
                          {activeTab === "zip"
                            ? "Max 250 MB · node_modules, venv & build caches are auto-stripped"
                            : "Audits base image tags, exposed ports, non-root user & secrets"}
                        </span>
                        <input
                          type="file"
                          accept={activeTab === "zip" ? ".zip" : "*"}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            if (activeTab === "zip") setZipFile(f);
                            else setDockerFile(f);
                          }}
                        />
                      </label>
                    </div>

                    <div className="md:col-span-4">
                      <label className="block font-mono text-[11px] uppercase text-[#A1A1AA]">
                        Project Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        placeholder="Auto from filename"
                        className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {activeTab === "live_url" && (
                  <div className="grid gap-4 md:grid-cols-12">
                    <div className="md:col-span-5">
                      <label className="block font-mono text-[11px] uppercase text-[#A1A1AA]">
                        Live Staging / API URL *
                      </label>
                      <input
                        type="url"
                        required
                        value={targetUrl}
                        onChange={(e) => setTargetUrl(e.target.value)}
                        placeholder="http://127.0.0.1:8000"
                        className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <label className="block font-mono text-[11px] uppercase text-[#A1A1AA]">
                        OpenAPI Spec URL (Optional)
                      </label>
                      <input
                        type="url"
                        value={openapiUrl}
                        onChange={(e) => setOpenapiUrl(e.target.value)}
                        placeholder="Auto-checks /openapi.json"
                        className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block font-mono text-[11px] uppercase text-[#A1A1AA]">
                        Label (Optional)
                      </label>
                      <input
                        type="text"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        placeholder="Auto from host"
                        className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-md bg-[#F59E0B] px-5 py-2.5 font-mono text-xs font-semibold text-[#0B0B0D] transition hover:bg-[#FBBF24] disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {submitting
                      ? "Optimizing Box & Profiling..."
                      : "Upload, Optimize & Profile"}
                  </button>
                </div>
              </form>
            </section>

            {/* Bottom Split: Saved Project Boxes (Left) + Active Profile Inspector (Right) */}
            <section className="mt-8 grid gap-6 lg:grid-cols-12">
              <aside className="lg:col-span-4">
                <div className="rounded-xl border border-[#222227] bg-[#121215] p-4">
                  <div className="flex items-center justify-between border-b border-[#1E1E24] pb-3 font-mono text-xs">
                    <span className="font-semibold text-white">
                      Saved Boxes ({projects.length})
                    </span>
                    <span className="text-[11px] text-[#F59E0B]">
                      {formatBytes(totalBoxBytes)} total
                    </span>
                  </div>

                  {loadingList ? (
                    <div className="py-8 text-center font-mono text-xs text-[#71717A]">
                      Loading workspace...
                    </div>
                  ) : projects.length === 0 ? (
                    <div className="py-8 text-center font-mono text-xs text-[#71717A]">
                      No project boxes yet. Upload your first repo or ZIP above.
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {projects.map((proj) => {
                        const isSelected = selectedProject?.id === proj.id;
                        const box = proj.profile_data.storage_box;
                        return (
                          <div
                            key={proj.id}
                            onClick={() => setSelectedProject(proj)}
                            className={`group flex cursor-pointer items-start justify-between gap-2 rounded-lg border p-3 transition ${
                              isSelected
                                ? "border-[#F59E0B]/60 bg-[#F59E0B]/10"
                                : "border-[#1E1E24] bg-[#0B0B0D] hover:border-[#32323D]"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-mono text-xs font-semibold text-white">
                                {proj.name}
                              </div>
                              <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-[#A1A1AA]">
                                <span className="uppercase text-[#F59E0B]">
                                  {proj.input_type}
                                </span>
                                {box && (
                                  <span>
                                    · {formatBytes(box.box_size_bytes)} ({box.saved_percent}% saved)
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(proj.id);
                              }}
                              title="Delete project & free storage box"
                              className="rounded p-1 text-[#71717A] opacity-70 hover:bg-red-500/15 hover:text-red-400 hover:opacity-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </aside>

              <div className="lg:col-span-8">
                {selectedProject ? (
                  <ProfileResultView
                    project={selectedProject}
                    onProjectUpdated={handleProjectUpdated}
                    onProceedToStep2={() => setActiveStep(2)}
                  />
                ) : (
                  <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-[#26262F] bg-[#121215] p-8 text-center">
                    <HardDrive className="h-8 w-8 text-[#F59E0B]/70" />
                    <div className="mt-3 font-mono text-sm font-semibold text-white">
                      No project selected
                    </div>
                    <p className="mt-1 max-w-sm text-xs text-[#71717A]">
                      Connect a Git repository, drop a ZIP archive, upload a
                      Dockerfile, or enter a Live URL above to pack it into an
                      optimized box and inspect its stack profile.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="border-b border-[#1D1D22] pb-6">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#F59E0B]">
            // WORKSPACE
          </div>
          <h1 className="mt-2 font-mono text-2xl font-bold text-white">
            Welcome, {user?.full_name}
          </h1>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            Authenticated via FastAPI JWT. Ready to build Part 1 (Multi-Option
            Input &amp; Stack Profiler) right here.
          </p>
        </div>

        <div className="mt-8 rounded-xl border border-[#222227] bg-[#121215] p-6">
          <h2 className="font-mono text-xs uppercase tracking-wider text-[#F59E0B]">
            Active session
          </h2>
          <dl className="mt-4 grid gap-4 font-mono text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[#71717A]">User ID</dt>
              <dd className="mt-1 text-white">#{user?.id}</dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Email</dt>
              <dd className="mt-1 text-white">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Status</dt>
              <dd className="mt-1 text-[#F59E0B]">
                {user?.is_active ? "Active" : "Inactive"}
              </dd>
            </div>
          </dl>
        </div>
      </main>
    </div>
  );
}