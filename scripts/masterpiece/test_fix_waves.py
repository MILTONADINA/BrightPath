#!/usr/bin/env python3
"""Mutation-sensitive tests for fix-wave resume and child failure handling."""

from __future__ import annotations

import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path


HERE = Path(__file__).resolve().parent
DISPATCHER = HERE / "fix-waves.sh"


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value) + "\n", encoding="utf-8")


class FixWaveDispatcherTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-fix-wave-")
        self.root = Path(self.temporary.name)
        self.plan = self.root / "waves.json"
        self.output = self.root / "out"
        write_json(
            self.plan,
            {
                "waves": [
                    {
                        "id": "W1",
                        "files": ["src/one.ts"],
                        "findings": [
                            {
                                "id": "F1",
                                "title": "one exact defect",
                                "path": "src/one.ts",
                            }
                        ],
                    }
                ]
            },
        )
        fake_bin = self.root / "bin"
        fake_bin.mkdir()
        fake = fake_bin / "codex"
        fake.write_text(
            """#!/usr/bin/env python3
import os, pathlib, sys
output = pathlib.Path(sys.argv[sys.argv.index('-o') + 1])
output.write_text(os.environ.get('FAKE_RESULT', 'partial prose') + '\\n')
raise SystemExit(int(os.environ.get('FAKE_EXIT', '0')))
""",
            encoding="utf-8",
        )
        fake.chmod(0o755)
        self.verify_marker = self.root / "central-verify.marker"
        verifier = self.root / "central-verifier.sh"
        verifier.write_text(
            """#!/bin/sh
printf 'verified\\n' > "$FIX_WAVE_VERIFY_MARKER"
exit "${FAKE_VERIFY_EXIT:-0}"
""",
            encoding="utf-8",
        )
        verifier.chmod(0o755)
        self.environment = {
            **os.environ,
            "PATH": f"{fake_bin}{os.pathsep}{os.environ['PATH']}",
            "FIX_WAVE_TEST_MODE": "1",
            "FIX_WAVE_TEST_VERIFIER": str(verifier),
            "FIX_WAVE_VERIFY_MARKER": str(self.verify_marker),
        }
        self.valid_result = json.dumps(
            {
                "schema_version": 1,
                "wave": "W1",
                "complete": True,
                "fixed": [
                    {
                        "id": "F1",
                        "title": "one exact defect",
                        "commit": "abc123",
                        "mutation_under": "regression failed under reverted code",
                        "mutation_over": "preservation failed under over-strict code",
                    }
                ],
                "refuted": [],
            }
        )

    def tearDown(self) -> None:
        self.temporary.cleanup()

    def run_dispatcher(self, **environment: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["bash", str(DISPATCHER), str(self.plan), str(self.output), "1"],
            check=False,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            env={**self.environment, **environment},
        )

    def test_non_json_output_is_not_a_resume_marker(self) -> None:
        first = self.run_dispatcher(FAKE_RESULT="partial prose")
        self.assertNotEqual(first.returncode, 0)
        self.assertNotIn("FIX WAVE DISPATCH COMPLETE", first.stdout)
        # Simulate the legacy dispatcher having published the agent's partial
        # final message directly at the resume path before it died.
        (self.output / "wave_W1.json").write_text("partial prose\n", encoding="utf-8")

        second = self.run_dispatcher(FAKE_RESULT=self.valid_result)
        self.assertEqual(second.returncode, 0, second.stdout + second.stderr)
        parsed = json.loads((self.output / "wave_W1.json").read_text(encoding="utf-8"))
        self.assertTrue(parsed["complete"])

    def test_nonzero_child_cannot_publish_even_if_it_wrote_valid_json(self) -> None:
        result = self.run_dispatcher(FAKE_RESULT=self.valid_result, FAKE_EXIT="7")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.output / "wave_W1.json").exists())

    def test_valid_result_is_resumed_without_spawning_a_child(self) -> None:
        first = self.run_dispatcher(FAKE_RESULT=self.valid_result)
        self.assertEqual(first.returncode, 0, first.stdout + first.stderr)
        second = self.run_dispatcher(FAKE_RESULT="partial prose", FAKE_EXIT="9")
        self.assertEqual(second.returncode, 0, second.stdout + second.stderr)

    def test_central_verification_is_required_before_complete(self) -> None:
        passed = self.run_dispatcher(FAKE_RESULT=self.valid_result)
        self.assertEqual(passed.returncode, 0, passed.stdout + passed.stderr)
        self.assertTrue(self.verify_marker.is_file())

        self.verify_marker.unlink()
        failed = self.run_dispatcher(
            FAKE_RESULT=self.valid_result,
            FAKE_VERIFY_EXIT="8",
        )
        self.assertNotEqual(failed.returncode, 0)
        self.assertNotIn("FIX WAVE DISPATCH COMPLETE", failed.stdout)


if __name__ == "__main__":
    unittest.main()
