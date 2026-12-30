import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

type FileTab = "plan" | "report";

const PLAN_LINES = [
  <>
    <span className="text-[#F59E0B]">const</span>{" "}
    <span className="text-white">auditPipeline</span> = {"{"}
  </>,
  <>
    {"  "}<span className="text-[#A1A1AA]">source:</span>{" "}
    <span className="text-[#FCD34D]">&apos;git://acme/orders-api#main&apos;</span>,
  </>,
  <>
    {"  "}<span className="text-[#A1A1AA]">container:</span>{" "}
    <span className="text-[#FCD34D]">&apos;./Dockerfile (port 8000)&apos;</span>,
  </>,
  <>
    {"  "}<span className="text-[#A1A1AA]">staticChecks:</span> [
    <span className="text-[#FCD34D]">&apos;Semgrep&apos;</span>,{" "}
    <span className="text-[#FCD34D]">&apos;Gitleaks&apos;</span>,{" "}
    <span className="text-[#FCD34D]">&apos;Trivy&apos;</span>],
  </>,
  <>
    {"  "}<span className="text-[#A1A1AA]">dynamicChecks:</span> [
    <span className="text-[#FCD34D]">&apos;OWASP ZAP&apos;</span>,{" "}
    <span className="text-[#FCD34D]">&apos;Schemathesis&apos;</span>,{" "}
    <span className="text-[#FCD34D]">&apos;k6&apos;</span>],
  </>,
  <>
    {"  "}<span className="text-[#A1A1AA]">sandbox:</span>{" "}
    <span className="text-[#FCD34D]">&apos;egress-locked · non-root&apos;</span>,
  </>,
  <>{"};"}</>,
  <></>,
  <>
    <span className="text-[#F59E0B]">async function</span>{" "}
    <span className="text-white">verifyBuild</span>() {"{"}
  </>,
  <>
    {"  "}<span className="text-[#F59E0B]">const</span> profile ={" "}
    <span className="text-[#F59E0B]">await</span>{" "}
    <span className="text-[#E4E4E7]">detectStack</span>(auditPipeline);
  </>,
  <>
    {"  "}<span className="text-[#F59E0B]">const</span> tests ={" "}
    <span className="text-[#F59E0B]">await</span>{" "}
    <span className="text-[#E4E4E7]">generateAndRun</span>(profile);
  </>,
  <>
    {"  "}<span className="text-[#F59E0B]">return</span>{" "}
    <span className="text-[#E4E4E7]">scoreSoftwareHealth</span>(tests);
  </>,
  <>{"}"}</>,
];

const REPORT_LINES = [
  <>{"{"}</>,
  <>
    {"  "}<span className="text-[#A1A1AA]">&quot;strengthScore&quot;:</span>{" "}
    <span className="text-[#F59E0B]">84</span>,
  </>,
  <>
    {"  "}<span className="text-[#A1A1AA]">&quot;strong&quot;:</span> [
  </>,
  <>
    {"    "}<span className="text-[#34D399]">&quot;Non-root UID 1001 verified&quot;</span>,
  </>,
  <>
    {"    "}<span className="text-[#34D399]">&quot;0 leaked keys across 84 commits&quot;</span>,
  </>,
  <>
    {"    "}<span className="text-[#34D399]">&quot;P95 latency 142ms @ 50 VUs&quot;</span>
  </>,
  <>{"  ],"}</>,
  <>
    {"  "}<span className="text-[#A1A1AA]">&quot;working&quot;:</span>{" "}
    <span className="text-[#FCD34D]">&quot;17/18 OpenAPI routes passed&quot;</span>,
  </>,
  <>
    {"  "}<span className="text-[#A1A1AA]">&quot;broken&quot;:</span> {"{"}
  </>,
  <>
    {"    "}<span className="text-[#A1A1AA]">&quot;id&quot;:</span>{" "}
    <span className="text-[#F87171]">&quot;CWE-89 SQL Injection&quot;</span>,
  </>,
  <>
    {"    "}<span className="text-[#A1A1AA]">&quot;file&quot;:</span>{" "}
    <span className="text-[#FCD34D]">&quot;app/routers/orders.py:47&quot;</span>,
  </>,
  <>
    {"    "}<span className="text-[#A1A1AA]">&quot;patchDiff&quot;:</span>{" "}
    <span className="text-[#34D399]">&quot;ready_to_verify&quot;</span>
  </>,
  <>{"  }"}</>,
  <>{"}"}</>,
];

export function AuditCodeWindow() {
  const [tab, setTab] = useState<FileTab>("plan");
  const lines = tab === "plan" ? PLAN_LINES : REPORT_LINES;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden rounded-xl border border-[#232328] bg-[#121215] shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
    >
      {/* Window Header */}
      <div className="flex items-center justify-between border-b border-[#202026] bg-[#16161A] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]/85" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]/85" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]/85" />
        </div>

        <div className="flex items-center gap-1 font-mono text-[11px]">
          <button
            onClick={() => setTab("plan")}
            className={`rounded px-2.5 py-1 transition ${
              tab === "plan"
                ? "bg-[#24242B] text-[#F59E0B]"
                : "text-[#71717A] hover:text-[#D4D4D8]"
            }`}
          >
            audit.plan.ts
          </button>
          <button
            onClick={() => setTab("report")}
            className={`rounded px-2.5 py-1 transition ${
              tab === "report"
                ? "bg-[#24242B] text-[#F59E0B]"
                : "text-[#71717A] hover:text-[#D4D4D8]"
            }`}
          >
            health.report.json
          </button>
        </div>

        <span className="font-mono text-[10px] font-medium text-[#F59E0B]">
          {tab === "plan" ? "TS" : "JSON"}
        </span>
      </div>

      {/* Syntax Highlighted Code Body */}
      <div className="min-h-[330px] overflow-x-auto px-5 py-5 font-mono text-xs leading-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {lines.map((content, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.035 }}
                className="flex"
              >
                <span className="w-8 shrink-0 select-none text-right pr-4 text-[#3F3F46]">
                  {idx + 1}
                </span>
                <span className="whitespace-pre text-[#D4D4D8]">{content}</span>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}