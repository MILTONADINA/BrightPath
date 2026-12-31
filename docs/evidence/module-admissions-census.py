"""Read-only named-reference census; not a proof about deployed data or dynamic SQL."""
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = (ROOT / "backend/prisma/schema.prisma").read_text()
MODELS = {}
for match in re.finditer(r"^model (admission_\w+)\s*\{(.*?)^\}", SCHEMA, re.M | re.S):
    name, body = match.groups()
    if name == "admission_number_settings":
        continue  # Settings owns this legacy numbering store, not Admissions.
    mapped = re.search(r'@@map\("([^"]+)"\)', body)
    MODELS[name] = {
        "table": mapped.group(1) if mapped else name,
        "schema_line": SCHEMA.count("\n", 0, match.start()) + 1,
        "readers": [], "writers": [], "other_named_references": [],
    }

tracked = subprocess.check_output(
    ["git", "ls-files", "-z"], cwd=ROOT, text=True,
).split("\0")
excluded = re.compile(r"(?:^|/)(?:tests?|testing|seed|fixtures?)(?:/|[-.])|\.(?:spec|test)\.|fixture", re.I)
read_methods = r"find\w+|count|aggregate|groupBy"
write_methods = r"create\w*|update\w*|upsert|delete\w*"
for relative in tracked:
    path = Path(relative)
    if not relative or path.suffix not in {".ts", ".js", ".mjs", ".cjs", ".sql", ".py", ".sh", ".tsx", ".dart"}:
        continue
    if not relative.startswith(("backend/", "supabase/", "scripts/", "apps/", "packages/")):
        continue
    if excluded.search(relative) or ".env" in path.name or "generated" in relative or "/integrations/supabase/" in relative:
        continue
    original = (ROOT / relative).read_text(errors="replace")
    source = original
    # Remove comments without moving line positions. Remaining named references
    # include string literals, aliases, provider table names and raw SQL for review.
    source = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group().count("\n"), source, flags=re.S)
    source = re.sub(r"(?m)^[ \t]*(?://|--|#).*$", "", source)
    assert source.count("\n") == original.count("\n"), f"Comment stripping moved source lines: {relative}"
    for model, row in MODELS.items():
        if not re.search(rf"\b{model}\b", source):
            continue
        for kind, methods in [("readers", read_methods), ("writers", write_methods)]:
            for match in re.finditer(rf"\b{model}\s*\.\s*(?:{methods})\s*\(", source):
                row[kind].append(f"{relative}:{source.count(chr(10), 0, match.start()) + 1}")
        table = re.escape(row["table"])
        raw_write = rf'\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|MERGE\s+INTO)\s+(?:"?public"?\s*\.\s*)?"?{table}"?\b'
        for match in re.finditer(raw_write, source, re.I):
            row["writers"].append(f"{relative}:{source.count(chr(10), 0, match.start()) + 1}:raw-sql")
        for number, line in enumerate(source.splitlines(), 1):
            if re.search(rf"\b{model}\b", line):
                row["other_named_references"].append(f"{relative}:{number}: {line.strip()}")

candidates = [name for name, row in MODELS.items() if row["readers"] and not row["writers"]]
print(json.dumps({"models": {
    name: {key: value for key, value in row.items()
           if key != "other_named_references" or name in candidates}
    for name, row in MODELS.items()
}, "read_without_detected_writer": candidates}, indent=2))
print(f"CENSUS: {len(MODELS)} admissions models; {len(candidates)} read-without-detected-writer candidates")
for name in candidates:
    row = MODELS[name]
    print(f"GAP: {name}; readers={len(row['readers'])}; detected_writers={len(row['writers'])}")
