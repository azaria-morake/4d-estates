import io
import logging
import shutil
from pathlib import Path
from typing import Optional

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

logger = logging.getLogger("4d_estates.media")

_CHUNK_SIZE = 64 * 1024
_MAX_IMAGE_DIM = 1920
_WEBP_QUALITY = 82

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_FLOORPLAN_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}
ALLOWED_FLOORPLAN_MIMES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
}


def compute_directory_bytes(media_dir: Path) -> int:
    """Return total bytes stored under the media directory."""
    if not media_dir.exists():
        return 0
    total = 0
    for item in media_dir.rglob("*"):
        if item.is_file():
            try:
                total += item.stat().st_size
            except OSError:
                continue
    return total


def _sanitize_filename(name: Optional[str], fallback: str) -> str:
    raw = (name or "").strip().replace("\\", "/").split("/")[-1]
    if not raw:
        return fallback
    cleaned = "".join(ch for ch in raw if ch.isalnum() or ch in "._- ")
    return cleaned.strip()[:120] or fallback


async def _read_stream_with_limit(upload: UploadFile, max_bytes: int) -> bytes:
    """Read an upload stream in 64 KB chunks while enforcing max_bytes."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(_CHUNK_SIZE)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            limit_mb = round(max_bytes / (1024 * 1024), 1)
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds the {limit_mb:g} MB upload limit.",
            )
        chunks.append(chunk)
    data = b"".join(chunks)
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    return data


async def save_uploaded_asset(
    *,
    upload: UploadFile,
    asset_type: str,
    media_dir: Path,
    realtor_id: str,
    artifact_id: str,
    asset_id: str,
    existing_count: int,
    max_image_bytes: int,
    max_floorplan_bytes: int,
    max_total_media_bytes: int,
    max_photos_per_artifact: int,
    max_floorplans_per_artifact: int,
) -> tuple[str, str, int, Optional[int], Optional[int], str]:
    """Validate, compress images to WebP, check 15 GB cap, and persist to disk.

    Returns (relative_storage_path, final_mime_type, final_bytes, width, height, safe_filename).
    """
    if asset_type not in ("image", "floorplan"):
        raise HTTPException(
            status_code=400,
            detail="Only image photos and floorplans are accepted.",
        )

    safe_name = _sanitize_filename(upload.filename, f"{asset_id}")
    ext = Path(safe_name).suffix.lower()
    content_type = (upload.content_type or "").split(";", 1)[0].strip().lower()

    if asset_type == "image":
        if existing_count >= max_photos_per_artifact:
            raise HTTPException(
                status_code=400,
                detail=f"Maximum of {max_photos_per_artifact} photos per Property Artifact reached.",
            )
        if ext not in ALLOWED_IMAGE_EXTENSIONS or (
            content_type and content_type not in ALLOWED_IMAGE_MIMES
        ):
            raise HTTPException(
                status_code=400,
                detail="Photos must be .jpg, .png, or .webp files. Videos are not supported.",
            )
        max_bytes = max_image_bytes
    else:
        if existing_count >= max_floorplans_per_artifact:
            raise HTTPException(
                status_code=400,
                detail=f"Maximum of {max_floorplans_per_artifact} floorplans per Property Artifact reached.",
            )
        if ext not in ALLOWED_FLOORPLAN_EXTENSIONS or (
            content_type and content_type not in ALLOWED_FLOORPLAN_MIMES
        ):
            raise HTTPException(
                status_code=400,
                detail="Floorplans must be .pdf, .jpg, .png, or .webp files.",
            )
        max_bytes = max_floorplan_bytes

    raw_bytes = await _read_stream_with_limit(upload, max_bytes)

    is_pdf = ext == ".pdf" or content_type == "application/pdf"
    if is_pdf:
        if not raw_bytes.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=400,
                detail="Invalid PDF floorplan file.",
            )
        final_bytes = raw_bytes
        final_mime = "application/pdf"
        out_name = f"{asset_id}.pdf"
        width: Optional[int] = None
        height: Optional[int] = None
    else:
        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                img = ImageOps.exif_transpose(img)
                if img.mode in ("RGBA", "LA", "P"):
                    background = Image.new("RGB", img.size, (248, 247, 244))
                    converted = img.convert("RGBA")
                    background.paste(converted, mask=converted.split()[-1])
                    img = background
                elif img.mode != "RGB":
                    img = img.convert("RGB")

                if max(img.size) > _MAX_IMAGE_DIM:
                    img.thumbnail((_MAX_IMAGE_DIM, _MAX_IMAGE_DIM), Image.Resampling.LANCZOS)

                width, height = img.size
                out_buf = io.BytesIO()
                img.save(out_buf, format="WEBP", quality=_WEBP_QUALITY, method=4)
                final_bytes = out_buf.getvalue()
        except (UnidentifiedImageError, OSError, ValueError) as exc:
            logger.warning("Rejected invalid image upload %s: %s", safe_name, exc)
            raise HTTPException(
                status_code=400,
                detail="Could not decode the uploaded image. Please use a valid JPG, PNG, or WebP.",
            ) from exc

        final_mime = "image/webp"
        out_name = f"{asset_id}.webp"

    used_bytes = compute_directory_bytes(media_dir)
    if used_bytes + len(final_bytes) > max_total_media_bytes:
        raise HTTPException(
            status_code=507,
            detail="Media storage allocation limit (15 GB) has been reached. Please contact support to expand capacity.",
        )

    rel_path = f"{realtor_id}/{artifact_id}/{out_name}"
    dest = media_dir / rel_path
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = dest.with_suffix(dest.suffix + ".tmp")
    try:
        tmp_path.write_bytes(final_bytes)
        tmp_path.replace(dest)
    except Exception:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        raise

    return rel_path, final_mime, len(final_bytes), width, height, safe_name


def resolve_media_file(
    media_dir: Path, realtor_id: str, artifact_id: str, filename: str
) -> Optional[Path]:
    """Safely resolve a stored media file while preventing directory traversal."""
    if not filename or ".." in filename or "/" in filename or "\\" in filename:
        return None
    if ".." in realtor_id or "/" in realtor_id or ".." in artifact_id or "/" in artifact_id:
        return None
    base = media_dir.resolve()
    target = (base / realtor_id / artifact_id / filename).resolve()
    try:
        target.relative_to(base)
    except ValueError:
        return None
    if not target.is_file():
        return None
    return target


def delete_media_file(media_dir: Path, storage_url: str) -> None:
    """Remove a locally stored media file if storage_url references /api/realtor/media/."""
    prefix = "/api/realtor/media/"
    if not storage_url or not storage_url.startswith(prefix):
        return
    rel = storage_url[len(prefix) :].strip("/")
    parts = rel.split("/")
    if len(parts) != 3:
        return
    path = resolve_media_file(media_dir, parts[0], parts[1], parts[2])
    if path is not None:
        path.unlink(missing_ok=True)


def delete_realtor_media(media_dir: Path, realtor_id: str) -> None:
    """Safely remove all uploaded media belonging to a realtor account."""
    if (
        not realtor_id
        or ".." in realtor_id
        or "/" in realtor_id
        or "\\" in realtor_id
    ):
        return
    base = media_dir.resolve()
    target = (base / realtor_id).resolve()
    try:
        target.relative_to(base)
    except ValueError:
        return
    if target == base or not target.exists():
        return
    shutil.rmtree(target, ignore_errors=True)
