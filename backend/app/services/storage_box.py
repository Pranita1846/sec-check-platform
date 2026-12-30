import hashlib
import io
import os
import tarfile
from pathlib import Path
from typing import Any

try:
    import zstandard as zstd

    HAS_ZSTD = True
except ImportError:
    HAS_ZSTD = False

# Local folder where compressed project boxes live (ignored by Git)
BOX_STORAGE_DIR = Path(__file__).resolve().parents[2] / "storage_boxes"
BOX_STORAGE_DIR.mkdir(parents=True, exist_ok=True)

STRIP_DIRS = {
    ".git",
    "node_modules",
    "venv",
    ".venv",
    "env",
    "__pycache__",
    ".pytest_cache",
    ".mypy_cache",
    "dist",
    "build",
    ".next",
    ".nuxt",
    "target",
    "coverage",
    ".idea",
    ".vscode",
}

STRIP_EXTENSIONS = {
    ".mp4",
    ".mov",
    ".avi",
    ".mkv",
    ".mp3",
    ".wav",
    ".zip",
    ".tar",
    ".gz",
    ".iso",
    ".exe",
    ".dll",
    ".so",
    ".dylib",
    ".pyc",
    ".pyo",
    ".DS_Store",
}

MAX_SINGLE_FILE_BYTES = 2 * 1024 * 1024  # Skip individual binaries > 2 MB


def _collect_clean_files(root_dir: Path) -> tuple[list[tuple[Path, str]], int, int, int]:
    """
    Walks root_dir and separates useful code files from heavy junk.
    Returns: (kept_files, raw_bytes, kept_bytes, skipped_count)
    """
    kept: list[tuple[Path, str]] = []
    raw_bytes = 0
    kept_bytes = 0
    skipped_count = 0

    for current_root, dirs, files in os.walk(root_dir):
        current_path = Path(current_root)

        # Count size of stripped folders so we can show true space saved
        kept_dirs = []
        for d in dirs:
            if d in STRIP_DIRS:
                skipped_count += 1
                for sub_root, _, sub_files in os.walk(current_path / d):
                    for sf in sub_files:
                        try:
                            raw_bytes += (Path(sub_root) / sf).stat().st_size
                        except OSError:
                            pass
            else:
                kept_dirs.append(d)
        dirs[:] = sorted(kept_dirs)

        for fname in sorted(files):
            fpath = current_path / fname
            try:
                size = fpath.stat().st_size
            except OSError:
                continue

            raw_bytes += size
            ext = fpath.suffix.lower()

            if ext in STRIP_EXTENSIONS or size > MAX_SINGLE_FILE_BYTES:
                skipped_count += 1
                continue

            rel_posix = fpath.relative_to(root_dir).as_posix()
            kept.append((fpath, rel_posix))
            kept_bytes += size

    return kept, raw_bytes, kept_bytes, skipped_count


def _build_deterministic_tar(files: list[tuple[Path, str]]) -> tuple[bytes, str]:
    """
    Creates a normalized in-memory tar stream + SHA-256 fingerprint
    (timestamps/UIDs zeroed so identical code always produces the same hash).
    """
    buf = io.BytesIO()
    hasher = hashlib.sha256()

    with tarfile.open(fileobj=buf, mode="w") as tar:
        for fpath, rel_name in files:
            data = fpath.read_bytes()
            hasher.update(rel_name.encode("utf-8"))
            hasher.update(data)

            info = tarfile.TarInfo(name=rel_name)
            info.size = len(data)
            info.mtime = 0
            info.uid = 0
            info.gid = 0
            info.mode = 0o644
            tar.addfile(info, io.BytesIO(data))

    return buf.getvalue(), hasher.hexdigest()


def _write_compressed_box(tar_bytes: bytes, sha256_hash: str) -> tuple[Path, str, bool]:
    """Compresses tar bytes into storage_boxes/<hash>.tar.zst (or .tar.xz), reusing if already stored."""
    ext = "tar.zst" if HAS_ZSTD else "tar.xz"
    algorithm = "zstd-level-9" if HAS_ZSTD else "lzma-xz"
    box_path = BOX_STORAGE_DIR / f"{sha256_hash[:24]}.{ext}"

    if box_path.exists():
        return box_path, algorithm, True  # Deduplicated: 0 extra disk bytes

    if HAS_ZSTD:
        compressor = zstd.ZstdCompressor(level=9)
        compressed = compressor.compress(tar_bytes)
        box_path.write_bytes(compressed)
    else:
        import lzma

        compressed = lzma.compress(tar_bytes, preset=6)
        box_path.write_bytes(compressed)

    return box_path, algorithm, False


def pack_directory_to_box(root_dir: Path, source_raw_bytes: int | None = None) -> dict[str, Any]:
    """Strips junk, deduplicates via SHA-256, and saves the project into an optimized compressed box."""
    kept_files, walked_raw_bytes, kept_bytes, skipped_count = _collect_clean_files(root_dir)
    baseline_raw = max(walked_raw_bytes, source_raw_bytes or 0, 1)

    tar_bytes, sha256_hash = _build_deterministic_tar(kept_files)
    box_path, algorithm, deduplicated = _write_compressed_box(tar_bytes, sha256_hash)
    box_size = box_path.stat().st_size

    saved_pct = round(max(0.0, (1.0 - (box_size / baseline_raw)) * 100.0), 1)

    return {
        "box_id": sha256_hash[:16],
        "sha256": sha256_hash,
        "box_filename": box_path.name,
        "algorithm": algorithm,
        "raw_size_bytes": baseline_raw,
        "stripped_size_bytes": kept_bytes,
        "box_size_bytes": box_size,
        "saved_percent": saved_pct,
        "kept_files_count": len(kept_files),
        "skipped_junk_count": skipped_count,
        "deduplicated": deduplicated,
    }


def pack_single_file_to_box(filename: str, content_bytes: bytes) -> dict[str, Any]:
    """Packs a standalone uploaded Dockerfile into an optimized box."""
    hasher = hashlib.sha256()
    hasher.update(filename.encode("utf-8"))
    hasher.update(content_bytes)
    sha256_hash = hasher.hexdigest()

    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as tar:
        info = tarfile.TarInfo(name=Path(filename).name or "Dockerfile")
        info.size = len(content_bytes)
        info.mtime = 0
        tar.addfile(info, io.BytesIO(content_bytes))

    box_path, algorithm, deduplicated = _write_compressed_box(buf.getvalue(), sha256_hash)
    box_size = box_path.stat().st_size
    raw_size = max(len(content_bytes), 1)
    saved_pct = round(max(0.0, (1.0 - (box_size / raw_size)) * 100.0), 1)

    return {
        "box_id": sha256_hash[:16],
        "sha256": sha256_hash,
        "box_filename": box_path.name,
        "algorithm": algorithm,
        "raw_size_bytes": raw_size,
        "stripped_size_bytes": len(content_bytes),
        "box_size_bytes": box_size,
        "saved_percent": saved_pct,
        "kept_files_count": 1,
        "skipped_junk_count": 0,
        "deduplicated": deduplicated,
    }


def unpack_box_to_dir(box_filename: str, destination_dir: Path) -> Path:
    """Unpacks a stored project box back into a clean temp folder for Part 2 scanners."""
    box_path = BOX_STORAGE_DIR / box_filename
    if not box_path.exists():
        raise FileNotFoundError(f"Storage box '{box_filename}' not found.")

    raw_compressed = box_path.read_bytes()
    if box_filename.endswith(".tar.zst"):
        if not HAS_ZSTD:
            raise RuntimeError("zstandard is required to unpack .tar.zst boxes.")
        tar_bytes = zstd.ZstdDecompressor().decompress(raw_compressed)
    else:
        import lzma

        tar_bytes = lzma.decompress(raw_compressed)

    destination_dir.mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(tar_bytes), mode="r:") as tar:
        tar.extractall(destination_dir, filter="data")

    return destination_dir


def delete_box_file(box_filename: str) -> None:
    """Deletes a box file from disk once no projects reference it."""
    box_path = BOX_STORAGE_DIR / box_filename
    if box_path.exists():
        box_path.unlink(missing_ok=True)