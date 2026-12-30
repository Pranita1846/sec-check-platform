import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Code2 } from "lucide-react";
import { authApi } from "../lib/api";

export function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await authApi.register({ full_name: fullName, email, password });
      navigate("/login", {
        state: { message: "Account created. Log in to open your workspace." },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0B0D] text-[#F4F4F5]">
      <header className="border-b border-[#1D1D22]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 font-mono text-sm font-semibold text-white">
            <Code2 className="h-5 w-5 text-[#F59E0B]" />
            VeriDock
          </Link>
          <Link to="/login" className="text-xs text-[#A1A1AA] hover:text-[#F59E0B]">
            Already have an account? Log in
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="rounded-xl border border-[#222227] bg-[#121215] p-8"
        >
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#F59E0B]">
            // NEW ACCOUNT
          </div>
          <h1 className="mt-2 font-mono text-2xl font-bold text-white">
            Create account
          </h1>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            Register to profile repositories and run automated security audits.
          </p>

          {error && (
            <div className="mt-5 rounded-md border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 font-mono text-xs text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="fullName" className="block font-mono text-xs text-[#A1A1AA]">
                Full name
              </label>
              <input
                id="fullName"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
                className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="email" className="block font-mono text-xs text-[#A1A1AA]">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="block font-mono text-xs text-[#A1A1AA]">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-md border border-[#27272F] bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-white placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-md bg-[#F59E0B] px-4 py-2.5 font-mono text-xs font-semibold text-[#0B0B0D] transition hover:bg-[#FBBF24] disabled:opacity-60"
            >
              {submitting ? "Creating account..." : "Create Account"}
            </button>
          </form>
        </motion.div>
      </main>
    </div>
  );
}