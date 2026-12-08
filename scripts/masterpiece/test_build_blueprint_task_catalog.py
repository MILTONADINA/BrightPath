"""INV-VERIFY-001: catalogue --check must reject drift without repairing it."""
import unittest

try:
    from .checker_cli_proof import CheckerCliProof
except ImportError:
    from checker_cli_proof import CheckerCliProof


class BlueprintCatalogCliProof(CheckerCliProof):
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
