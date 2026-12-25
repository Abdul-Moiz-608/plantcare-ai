"""Image validation and normalisation before model preprocessing.

Pillow-only (no PyTorch) so this can be unit-tested without the heavy
ML stack. The model's own ``AutoImageProcessor`` does the actual resizing /
normalisation for inference; this module only guarantees it receives a
valid, upright, RGB image within the configured size limit.
"""

from __future__ import annotations

import io

from PIL import Image, ImageOps

# Formats accepted by POST /predict, keyed by Pillow's format name.
ALLOWED_FORMATS: frozenset[str] = frozenset({"JPEG", "PNG", "WEBP"})

# Guard against decompression bombs: reject absurd pixel counts even when
# the compressed file is small.
MAX_PIXELS = 40_000_000  # 40 megapixels


class ImageValidationError(ValueError):
    """An uploaded image failed validation.

    ``code`` is the stable machine-readable error code returned to clients
    in the structured error envelope.
    """

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def exif_transpose_image(image: Image.Image) -> Image.Image:
    """Apply the EXIF orientation tag (phone photos) to the pixels."""
    return ImageOps.exif_transpose(image)


def convert_to_rgb(image: Image.Image) -> Image.Image:
    """Convert any mode (RGBA, P, L, CMYK, ...) to plain RGB.

    Alpha is composited onto white instead of being dropped to black,
    which better matches how a leaf photo on a transparent background
    would look to a human.
    """
    if image.mode == "RGB":
        return image
    if image.mode in ("RGBA", "LA") or (
        image.mode == "P" and "transparency" in image.info
    ):
        rgba = image.convert("RGBA")
        background = Image.new("RGB", rgba.size, (255, 255, 255))
        background.paste(rgba, mask=rgba.split()[3])
        return background
    return image.convert("RGB")


def validate_and_load_image(data: bytes, max_size_bytes: int) -> Image.Image:
    """Validate raw upload bytes and return an upright RGB image.

    Raises :class:`ImageValidationError` with one of:
    ``EMPTY_FILE``, ``IMAGE_TOO_LARGE``, ``UNSUPPORTED_IMAGE_FORMAT``,
    ``INVALID_IMAGE``.
    """
    if not data:
        raise ImageValidationError("EMPTY_FILE", "Uploaded file is empty.")
    if max_size_bytes > 0 and len(data) > max_size_bytes:
        raise ImageValidationError(
            "IMAGE_TOO_LARGE",
            f"Image is {len(data)} bytes; maximum allowed is "
            f"{max_size_bytes} bytes.",
        )

    # First pass: identify the real format from the bytes (never trust the
    # client-supplied filename or Content-Type) and verify integrity.
    try:
        with Image.open(io.BytesIO(data)) as probe:
            image_format = (probe.format or "").upper()
            width, height = probe.size
            probe.verify()
    except ImageValidationError:
        raise
    except Exception as exc:  # UnidentifiedImageError, SyntaxError, ...
        raise ImageValidationError(
            "INVALID_IMAGE", "Uploaded file is not a readable image."
        ) from exc

    if image_format not in ALLOWED_FORMATS:
        raise ImageValidationError(
            "UNSUPPORTED_IMAGE_FORMAT",
            f"Unsupported image format '{image_format or 'unknown'}'. "
            "Use JPEG, PNG or WebP.",
        )
    if width * height > MAX_PIXELS:
        raise ImageValidationError(
            "IMAGE_TOO_LARGE",
            f"Image dimensions {width}x{height} exceed the "
            f"{MAX_PIXELS} pixel limit.",
        )

    # verify() leaves the image unusable, so reopen and fully decode.
    try:
        with Image.open(io.BytesIO(data)) as opened:
            opened.load()
            image = opened.copy()
    except Exception as exc:
        raise ImageValidationError(
            "INVALID_IMAGE", "Uploaded image could not be decoded."
        ) from exc

    image = exif_transpose_image(image)
    image = convert_to_rgb(image)
    # Detach from any file-backed buffers before handing to the model.
    return image.copy()
