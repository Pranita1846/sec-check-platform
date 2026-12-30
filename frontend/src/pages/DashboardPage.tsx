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

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F5]">
      <header className="border-b border-[#1D1D22] bg-[#121215]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 font-mono text-sm font-semibold text-white">
            <Code2 className="h-5 w-5 text-[#F59E0B]" />
            VeriDock
          </Link>
          <div className="flex items-center gap-4">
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