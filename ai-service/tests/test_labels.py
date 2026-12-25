"""Label-parsing tests. Pure stdlib; app.labels has no heavy imports.

Run from the ai-service directory:
    python -m unittest discover -s tests -t . -v
(also collectable by pytest if installed)
"""

import unittest

from app.labels import CANONICAL_LABELS, normalize, parse_label

EXPECTED_CROPS = {
    "Apple", "Blueberry", "Cherry", "Corn (Maize)", "Grape", "Orange",
    "Peach", "Bell Pepper", "Potato", "Raspberry", "Soybean", "Squash",
    "Strawberry", "Tomato",
}


class CanonicalLabelsTest(unittest.TestCase):
    def test_there_are_38_unique_labels(self):
        self.assertEqual(len(CANONICAL_LABELS), 38)
        self.assertEqual(len(set(CANONICAL_LABELS)), 38)

    def test_every_canonical_label_parses(self):
        for label in CANONICAL_LABELS:
            with self.subTest(label=label):
                parsed = parse_label(label)
                self.assertEqual(parsed.raw, label)
                self.assertIn(parsed.crop, EXPECTED_CROPS)
                self.assertTrue(parsed.disease_name)
                self.assertNotIn("_", parsed.disease_name)
                self.assertNotIn("_", parsed.crop)
                if label.endswith("___healthy"):
                    self.assertTrue(parsed.is_healthy)
                    self.assertEqual(parsed.disease_name, "Healthy")
                else:
                    self.assertFalse(parsed.is_healthy)

    def test_all_14_crops_present_and_12_healthy_classes(self):
        parsed = [parse_label(label) for label in CANONICAL_LABELS]
        self.assertEqual({p.crop for p in parsed}, EXPECTED_CROPS)
        self.assertEqual(sum(1 for p in parsed if p.is_healthy), 12)


class SpecificLabelsTest(unittest.TestCase):
    def test_simple_label(self):
        parsed = parse_label("Tomato___Early_blight")
        self.assertEqual(parsed.crop, "Tomato")
        self.assertEqual(parsed.disease_name, "Early Blight")
        self.assertFalse(parsed.is_healthy)

    def test_corn_maize_and_trailing_underscore(self):
        parsed = parse_label("Corn_(maize)___Common_rust_")
        self.assertEqual(parsed.crop, "Corn (Maize)")
        self.assertEqual(parsed.disease_name, "Common Rust")

    def test_bell_pepper_word_order(self):
        parsed = parse_label("Pepper,_bell___Bacterial_spot")
        self.assertEqual(parsed.crop, "Bell Pepper")
        self.assertEqual(parsed.disease_name, "Bacterial Spot")

    def test_cherry_including_sour(self):
        parsed = parse_label("Cherry_(including_sour)___Powdery_mildew")
        self.assertEqual(parsed.crop, "Cherry")
        self.assertEqual(parsed.disease_name, "Powdery Mildew")

    def test_healthy_detection(self):
        parsed = parse_label("Potato___healthy")
        self.assertTrue(parsed.is_healthy)
        self.assertEqual(parsed.disease_name, "Healthy")

    def test_parenthesised_disease_keeps_spelling(self):
        # "Haunglongbing" is the label's own spelling; preserve it so the
        # display name still matches the raw label / seeded data.
        parsed = parse_label("Orange___Haunglongbing_(Citrus_greening)")
        self.assertEqual(parsed.crop, "Orange")
        self.assertIn("Haunglongbing", parsed.disease_name)
        self.assertIn("Citrus Greening", parsed.disease_name)

    def test_spaced_variant(self):
        parsed = parse_label("Tomato - Early blight")
        self.assertEqual(parsed.crop, "Tomato")
        self.assertEqual(parsed.disease_name, "Early Blight")

    def test_hyphen_inside_disease_is_not_a_separator(self):
        parsed = parse_label("Tomato___Spider_mites Two-spotted_spider_mite")
        self.assertEqual(parsed.crop, "Tomato")
        self.assertIn("Two-Spotted", parsed.disease_name)


class UnknownLabelsTest(unittest.TestCase):
    def test_unknown_format_is_graceful(self):
        parsed = parse_label("Mystery_leaf_condition")
        self.assertEqual(parsed.crop, "Unknown")
        self.assertEqual(parsed.disease_name, "Mystery Leaf Condition")
        self.assertFalse(parsed.is_healthy)

    def test_empty_and_none(self):
        for value in ("", "   ", None):
            with self.subTest(value=value):
                parsed = parse_label(value)
                self.assertEqual(parsed.crop, "Unknown")
                self.assertEqual(parsed.disease_name, "Unknown")
                self.assertFalse(parsed.is_healthy)

    def test_unknown_crop_with_separator_still_humanised(self):
        parsed = parse_label("Dragon_fruit___Stem_rot")
        self.assertEqual(parsed.crop, "Dragon Fruit")
        self.assertEqual(parsed.disease_name, "Stem Rot")


class NormalizeTest(unittest.TestCase):
    def test_normalize_strips_punctuation_and_case(self):
        self.assertEqual(normalize("Pepper,_bell"), "pepper bell")
        self.assertEqual(normalize("Corn_(maize)"), "corn maize")
        self.assertEqual(normalize(None), "")


if __name__ == "__main__":
    unittest.main()
