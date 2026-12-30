"""INV-VERIFY-001: synthetic, explicitly incomplete Blueprint input, never authority."""
import json
from pathlib import Path
from scripts.masterpiece import blueprint_reconciliation as blueprint
from scripts.masterpiece import build_blueprint_task_catalog as catalog


def prepare(directory):
    root = Path(directory)
    payload = b"# Fixture blueprint\nA user can reconcile an import.\n"
    (root / blueprint.CANONICAL_BLUEPRINT_PATH).write_bytes(payload)
    ledger = root / blueprint.CANONICAL_LEDGER_PATH
    ledger.parent.mkdir(parents=True, exist_ok=True)
    ledger.write_bytes(blueprint.incomplete_ledger_marker() + b"# Fixture ledger\n")
    manifest = blueprint.build_incomplete_manifest(payload, ledger.read_bytes())
    (root / blueprint.CANONICAL_MANIFEST_PATH).write_text(json.dumps(manifest))
    register = root / catalog.REGISTER_PATH
    register.parent.mkdir(parents=True, exist_ok=True)
    register.write_text("requirement_id,acceptance_ids,source_refs,disposition\nFIXTURE-001,FIXTURE-AC-001,fixture,CANDIDATE\n")
    (root / catalog.PRODUCT_SPEC_PATH).write_text("PROPOSED: awaiting CTO review\n")
    (root / catalog.CATALOG_PATH).write_bytes(catalog.catalogue_bytes(root))
