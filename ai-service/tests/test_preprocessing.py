"""Preprocessing tests. Stdlib + Pillow only; skipped if Pillow is absent.

Run from the ai-service directory:
    python -m unittest discover -s tests -t . -v
"""

import io
import unittest

try:
    from PIL import Image

    from app.preprocessing import (
        ImageValidationError,
        convert_to_rgb,
        exif_transpose_image,
        validate_and_load_image,
    )

    HAS_PILLOW = True
except ImportError:  # pragma: no cover
    HAS_PILLOW = False

MAX_SIZE = 10 * 1024 * 1024


def _image_bytes(image, fmt, **save_kwargs):
    buffer = io.BytesIO()
    image.save(buffer, format=fmt, **save_kwargs)
    return buffer.getvalue()


@unittest.skipUnless(HAS_PILLOW, "Pillow is not installed")
class ValidateAndLoadTest(unittest.TestCase):
    def test_png_rgb_round_trip(self):
        data = _image_bytes(Image.new("RGB", (32, 24), (0, 128, 0)), "PNG")
        image = validate_and_load_image(data, MAX_SIZE)
        self.assertEqual(image.mode, "RGB")
        self.assertEqual(image.size, (32, 24))

    def test_jpeg_accepted(self):
        data = _image_bytes(Image.new("RGB", (16, 16), (10, 20, 30)), "JPEG")
        self.assertEqual(validate_and_load_image(data, MAX_SIZE).mode, "RGB")

    def test_webp_accepted_if_supported(self):
        try:
            data = _image_bytes(Image.new("RGB", (16, 16), (10, 20, 30)), "WEBP")
        except Exception:
            self.skipTest("Pillow build has no WebP encoder")
        self.assertEqual(validate_and_load_image(data, MAX_SIZE).mode, "RGB")

    def test_rgba_png_becomes_rgb(self):
        data = _image_bytes(Image.new("RGBA", (8, 8), (255, 0, 0, 128)), "PNG")
        self.assertEqual(validate_and_load_image(data, MAX_SIZE).mode, "RGB")

    def test_grayscale_becomes_rgb(self):
        data = _image_bytes(Image.new("L", (8, 8), 200), "PNG")
        self.assertEqual(validate_and_load_image(data, MAX_SIZE).mode, "RGB")

    def test_gif_is_unsupported(self):
        data = _image_bytes(Image.new("RGB", (8, 8)), "GIF")
        with self.assertRaises(ImageValidationError) as ctx:
            validate_and_load_image(data, MAX_SIZE)
        self.assertEqual(ctx.exception.code, "UNSUPPORTED_IMAGE_FORMAT")

    def test_non_image_bytes_are_invalid(self):
        with self.assertRaises(ImageValidationError) as ctx:
            validate_and_load_image(b"this is not an image", MAX_SIZE)
        self.assertEqual(ctx.exception.code, "INVALID_IMAGE")

    def test_empty_file(self):
        with self.assertRaises(ImageValidationError) as ctx:
            validate_and_load_image(b"", MAX_SIZE)
        self.assertEqual(ctx.exception.code, "EMPTY_FILE")

    def test_oversized_file(self):
        data = _image_bytes(Image.new("RGB", (64, 64), (1, 2, 3)), "PNG")
        with self.assertRaises(ImageValidationError) as ctx:
            validate_and_load_image(data, max_size_bytes=10)
        self.assertEqual(ctx.exception.code, "IMAGE_TOO_LARGE")


@unittest.skipUnless(HAS_PILLOW, "Pillow is not installed")
class HelperTest(unittest.TestCase):
    def test_convert_to_rgb_modes(self):
        for mode in ("L", "RGBA", "P", "CMYK"):
            with self.subTest(mode=mode):
                self.assertEqual(
                    convert_to_rgb(Image.new(mode, (4, 4))).mode, "RGB"
                )
        rgb = Image.new("RGB", (4, 4))
        self.assertIs(convert_to_rgb(rgb), rgb)

    def test_exif_orientation_swaps_dimensions(self):
        # Orientation 6 = stored sideways; transposing must swap w/h.
        image = Image.new("RGB", (20, 10), (0, 100, 0))
        exif = Image.Exif()
        exif[274] = 6  # Orientation tag
        data = _image_bytes(image, "JPEG", exif=exif.tobytes())

        loaded = validate_and_load_image(data, MAX_SIZE)
        self.assertEqual(loaded.size, (10, 20))

    def test_exif_transpose_without_tag_is_noop(self):
        image = Image.new("RGB", (20, 10))
        self.assertEqual(exif_transpose_image(image).size, (20, 10))


if __name__ == "__main__":
    unittest.main()
