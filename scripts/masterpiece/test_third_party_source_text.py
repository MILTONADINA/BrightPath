#!/usr/bin/env python3
# BRIGHTPATH-GRAPH-PROOF-TEST: scripts.masterpiece.test_third_party_source_text.ThirdPartySourceTextProof.test_fictional_study_reproduction_is_flagged
"""Graph proof for the third-party source-text detector (INV-STRUCT-011).

Drives scripts/check-third-party-source-text.mjs through its real CLI, so the
graph proof exercises the same code path the local gate runs. Each fixture is
synthetic: it shares only the shape of a copied source line.

Run with: python3 -m unittest scripts.masterpiece.test_third_party_source_text
"""

import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DETECTOR = ROOT / "scripts" / "check-third-party-source-text.mjs"

# Synthetic study with no vendor mention, carrying Ruby statement shapes.
FICTIONAL_STUDY = (
    "# Study of FableLearn LMS\n"
    "\n"
    "```text\n"
    "def reserve_for(participant)\n"
    "  EXAMPLE_LIMIT = 1\n"
    "end\n"
    "```\n"
)


def run_detector(text):
    with tempfile.TemporaryDirectory(prefix="tp-source-text-proof-") as scratch:
        document = Path(scratch) / "study.md"
        document.write_text(text, encoding="utf-8")
        return subprocess.run(
            ["node", str(DETECTOR), "--files", str(document)],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )


class ThirdPartySourceTextProof(unittest.TestCase):
    def test_fictional_study_reproduction_is_flagged(self):
        result = run_detector(FICTIONAL_STUDY)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("INV-STRUCT-011", result.stderr)
        self.assertIn("[ruby-definition]", result.stderr)
        self.assertIn("[ruby-style-constant]", result.stderr)

    def test_drawing_surface_is_not_a_third_party_study(self):
        # Without a study marker the document is BrightPath's own, so
        # the third-party statement rules do not apply and it passes.
        text = FICTIONAL_STUDY.replace("Study of FableLearn LMS", "Notes on the HTML canvas")
        result = run_detector(text)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("PASS", result.stdout)


if __name__ == "__main__":
    unittest.main()
