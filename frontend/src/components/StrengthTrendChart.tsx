import { useState } from "react";
import { motion } from "framer-motion";

const POINTS = [
  { commit: "c1a9f0", label: "Initial", score: 54, note: "2 secrets + root Dockerfile" },
  { commit: "d4b21c", label: "Run #2", score: 68, note: "Secrets rotated + non-root UID" },
  { commit: "e8f04a", label: "Run #3", score: 78, note: "17/18 OpenAPI routes passing" },
  { commit: "f2a89d", label: "Run #4", score: 86, note: "CWE-89 SQLi patched & verified" },
  { commit: "a9c41e", label: "Latest", score: 94, note: "P95 < 150ms under k6 load" },
];

export function StrengthTrendChart() {
  const [activeIdx, setActiveIdx] = useState(4);

  const width = 440;
  const height = 165;
  const padX = 28;
  const padY = 20;

  const coords = POINTS.map((pt, i) => {
    const x = padX + (i / (POINTS.length - 1)) * (width - padX * 2);
    const y = height - padY - ((pt.score - 40) / 60) * (height - padY * 2);
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`)
    .join(" ");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`;

  const current = coords[activeIdx];

  return (
    <div className="rounded-xl border border-[#222227] bg-[#121215] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#F59E0B]">
          Strength Score Progression
        </span>
        <span className="font-mono text-xs text-[#E4E4E7]">
          {current.commit} ·{" "}
          <span className="font-semibold text-[#F59E0B]">{current.score}/100</span>
        </span>
      </div>

      <div className="mt-4">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-40 w-full overflow-visible">
          <defs>
            <linearGradient id="amberFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Minimal horizontal guide lines */}
          {[0.2, 0.5, 0.8].map((ratio, idx) => (
            <line
              key={idx}
              x1={padX}
              x2={width - padX}
              y1={padY + ratio * (height - padY * 2)}
              y2={padY + ratio * (height - padY * 2)}
              stroke="#202026"
              strokeWidth="1"
            />
          ))}

          {/* Soft amber area fill */}
          <motion.path
            d={areaPath}
            fill="url(#amberFill)"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, delay: 0.2 }}
          />

          {/* Animated drawing amber curve */}
          <motion.path
            d={linePath}
            fill="none"
            stroke="#F59E0B"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Interactive commit nodes */}
          {coords.map((pt, i) => {
            const isActive = i === activeIdx;
            return (
              <g
                key={pt.commit}
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => setActiveIdx(i)}
                className="cursor-pointer"
              >
                {isActive && (
                  <circle cx={pt.x} cy={pt.y} r="9" fill="#F59E0B" fillOpacity="0.2" />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 4.5 : 3.5}
                  fill={isActive ? "#FBBF24" : "#121215"}
                  stroke="#F59E0B"
                  strokeWidth="2"
                />
                <text
                  x={pt.x}
                  y={height - 3}
                  textAnchor="middle"
                  className="fill-[#71717A] font-mono text-[10px]"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#1E1E24] pt-3 font-mono text-[11px] text-[#A1A1AA]">
        <span>Commit delta: {current.note}</span>
        <span className="text-[#F59E0B]">hover points</span>
      </div>
    </div>
  );
}