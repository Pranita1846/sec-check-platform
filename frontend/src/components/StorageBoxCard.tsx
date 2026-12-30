import { HardDrive, Layers, Sparkles } from "lucide-react";
import type { StorageBoxInfo } from "../lib/api";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function StorageBoxCard({ box }: { box: StorageBoxInfo }) {
  const fillPercent = Math.max(
    4,
    Math.min(100, Math.round((box.box_size_bytes / Math.max(box.raw_size_bytes, 1)) * 100))
  );

  return (
    <div className="rounded-xl border border-[#F59E0B]/30 bg-[#141418] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
          <HardDrive className="h-4 w-4 text-[#F59E0B]" />
          Optimized Storage Box
          <span className="rounded border border-[#2A2A32] bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-normal text-[#A1A1AA]">
            {box.algorithm}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          {box.deduplicated && (
            <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
              <Sparkles className="h-3 w-3" />
              Deduplicated (0 B extra)
            </span>
          )}
          <span className="font-semibold text-[#F59E0B]">
            {box.saved_percent}% smaller
          </span>
        </div>
      </div>

      {/* Visual Before vs. After Size Bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between font-mono text-[11px] text-[#A1A1AA]">
          <span>
            Original: <strong className="text-white">{formatBytes(box.raw_size_bytes)}</strong>
          </span>
          <span>
            Stored Box:{" "}
            <strong className="text-[#F59E0B]">{formatBytes(box.box_size_bytes)}</strong>
          </span>
        </div>

        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#22222A]">
          <div
            className="h-full rounded-full bg-[#F59E0B] transition-all duration-500"
            style={{ width: `${fillPercent}%` }}
          />
        </div>
      </div>

      {/* Box Telemetry Footer */}
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#202027] pt-3 font-mono text-[11px] sm:grid-cols-4">
        <div>
          <div className="text-[#71717A]">BOX HASH</div>
          <div className="mt-0.5 truncate text-[#E4E4E7]">{box.box_id}</div>
        </div>
        <div>
          <div className="text-[#71717A]">CLEAN FILES</div>
          <div className="mt-0.5 text-white">{box.kept_files_count}</div>
        </div>
        <div>
          <div className="text-[#71717A]">JUNK STRIPPED</div>
          <div className="mt-0.5 text-[#FCD34D]">{box.skipped_junk_count} items</div>
        </div>
        <div>
          <div className="text-[#71717A]">ARCHIVE</div>
          <div className="mt-0.5 flex items-center gap-1 truncate text-[#A1A1AA]">
            <Layers className="h-3 w-3 shrink-0 text-[#F59E0B]" />
            <span className="truncate">{box.box_filename}</span>
          </div>
        </div>
      </div>
    </div>
  );
}