#!/usr/bin/env python3
"""Local diagnostic evidence only: no network, Docker, deployment, or secrets input.

Uses the same module selector on the launch commit and the working tree. Logs
and coverage are stored under TMPDIR. Mutation mode changes only a scratch copy.
The canonical whole-backend runner remains the supervisor's responsibility.
"""
import argparse
import io
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[2]
BASE = "a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83"
MODULES = ["analytics", "search", "finance", "app-version", "communication", "auth", "supabase"]
SOURCES = [
    "analytics/insights-gemini.service.ts",
    "search/search.service.ts",
    "finance/payment-provider-query.service.ts",
    "communication/email/email-sender.service.ts",
    "supabase/supabase.service.ts",
    "server-runtime.helper.ts",
    "app-setup.ts",
    "app-version/app-version.helpers.ts",
    "communication/sms/sms-sender-dispatch.helper.ts",
    "auth/bff-web-session.runtime.ts",
]


def run(command, cwd=ROOT):
    return subprocess.run(command, cwd=cwd, text=True, capture_output=True, check=False)


def guard():
    command = ["python3", str(Path.home() / "Library/Application Support/BrightPath/tools/workers/mem-guard.py"), "--wait", "600"]
    result = run(command)
    print(result.stdout.strip(), flush=True)
    if result.returncode:
        raise RuntimeError("memory guard refused heavy command")


def base_tree(directory):
    tree = directory / "base"
    tree.mkdir(exist_ok=True)
    names = run(["git", "ls-tree", "-r", "--name-only", BASE]).stdout.splitlines()
    # Archive only tracked source/documentation. Do not even ask Git for an
    # environment, credential, owner key, or binary file.
    suffixes = {".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".sql", ".yaml", ".yml", ".toml", ".py", ".sh", ".dart", ".csv", ".prisma"}
    selected = []
    for name in names:
        path = Path(name)
        if any(part.startswith(".env") or part in {"secrets", "seed-credentials", ".ssh"} for part in path.parts):
            continue
        if path.suffix in suffixes and not re.search(r"(?:^|/)(?:private|owner)[-_]key(?:[./-]|$)", name):
            selected.append(name)
    for start in range(0, len(selected), 150):
        archive = subprocess.run(["git", "archive", BASE, "--", *selected[start:start + 150]], cwd=ROOT, capture_output=True, check=True)
        with tarfile.open(fileobj=io.BytesIO(archive.stdout)) as stream:
            for member in stream.getmembers():
                relative = Path(member.name)
                if relative.is_absolute() or ".." in relative.parts or not (member.isfile() or member.isdir()):
                    raise RuntimeError("refused non-source archive entry")
                target = tree / relative
                if member.isdir():
                    target.mkdir(parents=True, exist_ok=True)
                else:
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(stream.extractfile(member).read())
    for relative in ["node_modules", "backend/node_modules"]:
        link = tree / relative
        if not link.is_symlink():
            link.symlink_to(ROOT / relative, target_is_directory=True)
    return tree


def jest(tree, selector, output, coverage=None):
    guard()
    command = ["nice", "-n", "10", str(ROOT / "backend/node_modules/.bin/jest"),
               "--maxWorkers=3", "--testRegex=.*(?:\\.spec\\.ts|\\.repo-contract\\.test\\.ts)$",
               "--testPathIgnorePatterns=\\.integration\\.spec\\.ts$", "--testPathPatterns=" + selector]
    if coverage is not None:
        module, destination = coverage
        patterns = [module + "/**/*.ts"] if module != "bootstrap" else ["app-setup.ts", "server-runtime.helper.ts"]
        command += ["--coverage", "--coverageDirectory=" + str(destination), "--coverageReporters=json", "--coverageReporters=text-summary", "--coverageThreshold={}"]
        command += ["--collectCoverageFrom=" + pattern for pattern in patterns + ["!**/*.spec.ts", "!**/*.repo-contract.test.ts", "!**/*.spec-helper.ts", "!**/*.d.ts"]]
    print("COMMAND: cd " + shlex.quote(str(tree / "backend")) + " && " + shlex.join(command), flush=True)
    result = run(command, tree / "backend")
    text = result.stdout + result.stderr
    output.write_text(text)
    for line in text.splitlines():
        if re.match(r"^(Test Suites:|Tests:|Statements|Branches|Functions|Lines|FAIL )", line):
            print(line, flush=True)
    return result.returncode, text


def module_runs(tree, directory, label, modules):
    results = {}
    for module in modules:
        selector = "^.*src/" + module + "/" if module != "bootstrap" else "^.*src/(app-setup|server-runtime)[^/]*\\.spec\\.ts$"
        coverage = directory / (label + "-cov-" + module)
        code, text = jest(tree, selector, directory / (label + "-" + module + ".log"), (module, coverage))
        summary = next((line for line in text.splitlines() if line.startswith("Statements")), "NO COVERAGE SUMMARY")
        print(f"MODULE {label} {module}: exit={code}; {summary}", flush=True)
        results[module] = {"exit": code, "summary": summary, "coverage": str(coverage)}
        (directory / (label + "-" + module + ".json")).write_text(json.dumps(results[module], indent=2))
    return results


def mutations(tree, directory):
    # Use current tests and all current implementations together, then replace
    # exactly one implementation with its launch-commit form for each RED.
    for source in SOURCES:
        target = tree / "backend/src" / source
        target.write_text((ROOT / "backend/src" / source).read_text())
        spec = source.removesuffix(".ts") + ".config-refusal.spec.ts"
        (tree / "backend/src" / spec).write_text((ROOT / "backend/src" / spec).read_text())
    results = []
    for index, source in enumerate(SOURCES):
        target = tree / "backend/src" / source
        current = target.read_text()
        original = run(["git", "show", BASE + ":backend/src/" + source]).stdout
        target.write_text(original)
        selector = re.escape(source.removesuffix(".ts") + ".config-refusal.spec.ts") + "$"
        red, _ = jest(tree, selector, directory / f"mutation-{index}-red.log")
        target.write_text(current)
        green, _ = jest(tree, selector, directory / f"mutation-{index}-restored.log")
        outcome = red != 0 and green == 0
        print(f"MUTATION {source}: defect_exit={red} restored_exit={green} proof={'PASS' if outcome else 'FAIL'}", flush=True)
        results.append({"file": source, "defect_exit": red, "restored_exit": green})
    return results


def analyze(directory):
    results = []
    cache = {}
    for source in SOURCES:
        module = source.split("/")[0] if "/" in source else "bootstrap"
        if module not in cache:
            path = directory / ("working-cov-" + module) / "coverage-final.json"
            cache[module] = json.loads(path.read_text())
        row = cache[module][str(ROOT / "backend/src" / source)]
        diff = run(["git", "diff", BASE, "--unified=0", "--", "backend/src/" + source]).stdout
        changed = set()
        for start, length in re.findall(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@", diff, re.MULTILINE):
            changed.update(range(int(start), int(start) + (int(length) if length else 1)))
        uncovered = []
        for identity, location in row["statementMap"].items():
            lines = set(range(location["start"]["line"], location["end"]["line"] + 1))
            if lines & changed and row["s"][identity] == 0:
                uncovered.append(location["start"]["line"])
        functions = []
        for identity, function in row["fnMap"].items():
            location = function["loc"]
            lines = set(range(location["start"]["line"], location["end"]["line"] + 1))
            if lines & changed and row["f"][identity] == 0:
                functions.append(location["start"]["line"])
        print(f"CHANGED_COVERAGE {source}: uncovered_statements={uncovered} uncovered_functions={functions}", flush=True)
        results.append({"file": source, "uncovered_statements": uncovered, "uncovered_functions": functions})
    (directory / "changed-coverage.json").write_text(json.dumps(results, indent=2))
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["base", "working", "mutations", "analyze"])
    parser.add_argument("--directory")
    parser.add_argument("--module", choices=MODULES + ["bootstrap"])
    args = parser.parse_args()
    directory = Path(args.directory) if args.directory else Path(tempfile.mkdtemp(prefix="config-refusal-backend-", dir=os.environ["TMPDIR"]))
    print("EVIDENCE_DIR=" + str(directory), flush=True)
    modules = [args.module] if args.module else MODULES + ["bootstrap"]
    if args.mode == "base":
        tree = base_tree(directory)
        result = module_runs(tree, directory, "base", modules)
    elif args.mode == "working":
        result = module_runs(ROOT, directory, "working", modules)
    elif args.mode == "mutations":
        result = mutations(directory / "base", directory)
    else:
        result = analyze(directory)
    (directory / (args.mode + ".json")).write_text(json.dumps(result, indent=2))
    if args.mode == "mutations":
        return 0 if all(row["defect_exit"] != 0 and row["restored_exit"] == 0 for row in result) else 1
    if args.mode == "analyze":
        return 0 if all(not row["uncovered_statements"] and not row["uncovered_functions"] for row in result) else 1
    return 0 if all(row["exit"] == 0 for row in result.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
