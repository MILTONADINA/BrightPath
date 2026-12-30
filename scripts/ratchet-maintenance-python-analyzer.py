#!/usr/bin/env python3
"""AST inventory of Python filesystem writes for INV-VERIFY-038."""

from __future__ import annotations

import ast
import json
import re
import sys


WRITE_METHODS = {
    "append_text",
    "chmod",
    "rename",
    "replace",
    "touch",
    "unlink",
    "write",
    "write_bytes",
    "write_text",
    "writelines",
}
DESTINATION_SECOND = {
    "os.link",
    "os.rename",
    "os.replace",
    "os.symlink",
    "shutil.copy",
    "shutil.copy2",
    "shutil.copyfile",
    "shutil.copytree",
    "shutil.move",
}


class Analyzer(ast.NodeVisitor):
    def __init__(self, source: str) -> None:
        self.source = source
        # ast.get_source_segment re-splits the whole file on every call, which made
        # a 27k-line file quadratic and tripped the policy's analyzer timeout.
        self.lines = re.findall(r"[^\r\n]*(?:\r\n|\n|\r)|[^\r\n]+", source)
        self.aliases: dict[str, str] = {
            "open": "builtins.open",
            "Path": "pathlib.Path",
        }
        self.path_values: dict[str, str] = {}
        self.handles: dict[str, tuple[str, str]] = {}
        self.write_targets: list[str] = []

    def segment(self, node: ast.AST | None) -> str:
        if node is None:
            return "<unknown>"
        return self.source_segment(node) or "<unknown>"

    def source_segment(self, node: ast.AST) -> str | None:
        try:
            first, last = node.lineno - 1, node.end_lineno - 1
            start, end = node.col_offset, node.end_col_offset
        except AttributeError:
            return None
        if first == last:
            return self.lines[first].encode()[start:end].decode()
        head = self.lines[first].encode()[start:].decode()
        tail = self.lines[last].encode()[:end].decode()
        return "".join([head, *self.lines[first + 1 : last], tail])

    def canonical(self, node: ast.AST) -> str:
        if isinstance(node, ast.Name):
            return self.aliases.get(node.id, node.id)
        if isinstance(node, ast.Attribute):
            return f"{self.canonical(node.value)}.{node.attr}"
        if isinstance(node, ast.Call):
            return f"{self.canonical(node.func)}()"
        return self.segment(node)

    def bind_target(self, target: ast.AST, value: ast.AST) -> None:
        if not isinstance(target, ast.Name):
            return
        canonical = self.canonical(value)
        if isinstance(value, (ast.Name, ast.Attribute)):
            self.aliases[target.id] = canonical
        if (
            isinstance(value, ast.Call)
            and self.canonical(value.func) == "pathlib.Path"
            and value.args
        ):
            self.path_values[target.id] = self.target_text(value.args[0])
        if isinstance(value, ast.Call) and self.canonical(value.func) in {
            "builtins.open",
            "io.open",
        }:
            target_text = self.target_text(value.args[0]) if value.args else "<unknown>"
            mode = self.segment(value.args[1]) if len(value.args) > 1 else "'r'"
            self.handles[target.id] = (target_text, mode)

    def visit_Import(self, node: ast.Import) -> None:
        for item in node.names:
            self.aliases[item.asname or item.name.split(".")[0]] = item.name

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        module = node.module or ""
        for item in node.names:
            self.aliases[item.asname or item.name] = f"{module}.{item.name}"

    def visit_Assign(self, node: ast.Assign) -> None:
        for target in node.targets:
            self.bind_target(target, node.value)
        self.generic_visit(node)

    def visit_AnnAssign(self, node: ast.AnnAssign) -> None:
        if node.value is not None:
            self.bind_target(node.target, node.value)
        self.generic_visit(node)

    def visit_With(self, node: ast.With) -> None:
        for item in node.items:
            if item.optional_vars is not None:
                self.bind_target(item.optional_vars, item.context_expr)
        self.generic_visit(node)

    def writable_open(self, node: ast.Call) -> bool:
        if len(node.args) > 1:
            mode = self.segment(node.args[1])
        else:
            mode_keyword = next(
                (item.value for item in node.keywords if item.arg == "mode"),
                None,
            )
            mode = self.segment(mode_keyword) if mode_keyword is not None else "'r'"
        return any(character in mode.lower() for character in ("w", "a", "x", "+"))

    def method_target(self, value: ast.AST) -> str:
        if isinstance(value, ast.Call) and self.canonical(value.func) == "pathlib.Path":
            return self.target_text(value.args[0]) if value.args else "<unknown>"
        if isinstance(value, ast.Name):
            if value.id in self.path_values:
                return self.path_values[value.id]
            if value.id in self.handles:
                return self.handles[value.id][0]
        return self.target_text(value)

    def target_text(self, value: ast.AST) -> str:
        if isinstance(value, ast.Name):
            if value.id in self.path_values:
                return self.path_values[value.id]
            if value.id in self.handles:
                return self.handles[value.id][0]
            resolved = self.aliases.get(value.id)
            if resolved is not None:
                return resolved
        return self.segment(value)

    def visit_Call(self, node: ast.Call) -> None:
        canonical = self.canonical(node.func)
        if canonical in {"builtins.open", "io.open"} and self.writable_open(node):
            self.write_targets.append(
                self.target_text(node.args[0]) if node.args else "<unknown>"
            )
        elif canonical == "os.open" and len(node.args) > 1:
            flags = self.segment(node.args[1])
            if any(flag in flags for flag in ("O_WRONLY", "O_RDWR", "O_CREAT", "O_TRUNC")):
                self.write_targets.append(
                    self.target_text(node.args[0]) if node.args else "<unknown>"
                )
        elif canonical in DESTINATION_SECOND:
            self.write_targets.append(
                self.target_text(node.args[1]) if len(node.args) > 1 else "<unknown>"
            )
        elif (
            isinstance(node.func, ast.Attribute)
            and node.func.attr == "open"
            and self.writable_open(node)
        ):
            self.write_targets.append(self.method_target(node.func.value))
        elif (
            isinstance(node.func, ast.Attribute)
            and node.func.attr in {"rename", "replace"}
        ):
            self.write_targets.append(
                self.target_text(node.args[0]) if node.args else "<unknown>"
            )
        elif isinstance(node.func, ast.Attribute) and node.func.attr in WRITE_METHODS:
            self.write_targets.append(self.method_target(node.func.value))
        elif canonical.rsplit(".", 1)[-1] in WRITE_METHODS:
            self.write_targets.append(
                self.target_text(node.args[0]) if node.args else "<unknown>"
            )
        self.generic_visit(node)


def analyze(source: str) -> dict[str, object]:
    try:
        tree = ast.parse(source)
    except SyntaxError as error:
        return {"parse_error": str(error), "write_targets": []}
    analyzer = Analyzer(source)
    analyzer.visit(tree)
    return {"parse_error": None, "write_targets": analyzer.write_targets}


def main() -> int:
    # The caller passes the payload as a file path; reading stdin to EOF hung
    # when the parent never closed the pipe (2026-11-21, blocked in read(2)).
    if len(sys.argv) > 1:
        with open(sys.argv[1], encoding="utf-8") as handle:
            payload = json.load(handle)
    else:
        payload = json.load(sys.stdin)
    if not isinstance(payload, dict):
        raise ValueError("expected a path-to-source object")
    result = {
        path: analyze(source)
        for path, source in payload.items()
        if isinstance(path, str) and isinstance(source, str)
    }
    json.dump(result, sys.stdout, sort_keys=True)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
