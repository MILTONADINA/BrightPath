"""INV-VERIFY-001: catalogue --check must reject drift without repairing it."""
# BRIGHTPATH-GRAPH-PROOF-TEST: scripts.masterpiece.test_build_blueprint_task_catalog.BlueprintCatalogCliProof.test_selftest_rejects_a_disabled_drift_decision
import unittest

try:
    from .checker_cli_proof import CheckerCliProof
except ImportError:
    from checker_cli_proof import CheckerCliProof


class BlueprintCatalogCliProof(CheckerCliProof):
    def test_selftest_rejects_a_disabled_drift_decision(self):
        script = self.copy_script("build_blueprint_task_catalog.py")
        original = script.read_text()
        guard = "if not output.is_file() or output.is_symlink() or output.read_bytes() != expected:"
        self.assertEqual(original.count(guard), 1)

        def execute():
            result = self.run_python(script, "--selftest")
            self.assertEqual(script.read_text(), current_source[0])
            if result.returncode == 1:
                self.assertEqual(result.stdout.count("SELFTEST FAIL"), 10, result.stdout)
                self.assertNotIn("SELFTEST FAIL clean", result.stdout)
                self.assertNotIn("SELFTEST PASS", result.stdout)
            return result

        def replace_source(source):
            current_source[0] = source
            script.write_text(source)

        current_source = [original]
        self.cycle(
            "blueprint-catalog-selftest", execute,
            lambda: replace_source(original.replace(guard, "if False:")),
            lambda: replace_source(original),
            failure="blueprint-task-catalog: SELFTEST FAIL missing-catalogue",
            success="blueprint-task-catalog: SELFTEST PASS 10 hostile cases classified",
        )

    def test_check_rejects_stale_catalogue_and_is_read_only(self):
        self.blueprint_fixture()
        script = self.copy_script("build_blueprint_task_catalog.py")
        output = self.root / "docs/product/BLUEPRINT_RECONCILIATION_TASKS.json"
        original = output.read_bytes()

        def execute():
            before = output.read_bytes()
            result = self.run_python(script, "--root", self.root, "--check")
            self.assertEqual(output.read_bytes(), before)
            return result

        self.cycle(
            "blueprint-catalog", execute,
            lambda: output.write_bytes(b"{}\n"), lambda: output.write_bytes(original),
            failure="Blueprint reconciliation task catalogue is missing or stale",
            success="Blueprint reconciliation task catalogue is current",
        )


if __name__ == "__main__":
    unittest.main()
