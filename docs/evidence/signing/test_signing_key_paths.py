#!/usr/bin/env python3
"""Exercise only AST-isolated key-path checks; never call SIGN or a signer."""
import ast
import builtins
import contextlib
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent


class PendingKeyPathTests(unittest.TestCase):
    script = "sign_pending_cells_126.py"

    def setUp(self):
        self.source = (HERE / self.script).read_text()
        tree = ast.parse(self.source, filename=self.script)
        sign = next(node for node in tree.body
                    if isinstance(node, ast.FunctionDef) and node.name == "sign")
        start = next(index for index, node in enumerate(sign.body)
                     if isinstance(node, ast.Assign)
                     and any(isinstance(target, ast.Name) and target.id == "key"
                             for target in node.targets))
        end = next(index for index, node in enumerate(sign.body[start:], start)
                   if isinstance(node, ast.Expr)
                   and "environment overrides the owner" in (ast.get_source_segment(self.source, node) or ""))
        # Compile only the existing path-validation statements, not the sign function.
        isolated = ast.Module(body=sign.body[start:end], type_ignores=[])
        for node in ast.walk(isolated):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                self.assertNotIn(node.func.id, {"git", "sign", "input", "exec", "eval"})
        self.checks = compile(isolated, self.script, "exec")
        self.directory = self._enter_context(tempfile.TemporaryDirectory(
            prefix="key-path-contract-", dir=HERE))
        self.root = Path(self.directory).resolve()
        self.public = self.root / "owner.pub"
        self.allowed = self.root / "allowed_signers"
        # Empty fixtures contain no key material and are never read.
        self.public.touch()
        self.allowed.touch()
        self.config = {"user.signingkey": str(self.public),
                       "gpg.ssh.allowedSignersFile": str(self.allowed)}

    def _enter_context(self, manager):
        value = manager.__enter__()
        self.addCleanup(manager.__exit__, None, None, None)
        return value

    def check_paths(self):
        def require(condition, message):
            if not condition:
                raise RuntimeError(message)
        namespace = {"Path": Path, "require": require,
                     "allowed": self.config.get("gpg.ssh.allowedSignersFile", ""),
                     "config": lambda name: self.config.get(name, "")}
        with contextlib.ExitStack() as stack:
            reads = [stack.enter_context(mock.patch.object(
                owner, name, side_effect=AssertionError(
                    "KEY-PATH CONTRACT FAIL: " + self.script + " attempted Python file I/O")))
                for owner, name in ((builtins, "open"), (Path, "open"),
                                    (Path, "read_text"), (Path, "read_bytes"))]
            stack.enter_context(mock.patch.object(subprocess, "run", side_effect=AssertionError(
                "key-path checks must not invoke a subprocess")))
            try:
                exec(self.checks, namespace)
            finally:
                for read in reads:
                    read.assert_not_called()
        return namespace

    def test_public_key_is_never_opened_by_python(self):
        values = self.check_paths()
        self.assertEqual(values["key"], str(self.public))

    def test_symlinked_public_key_is_refused(self):
        link = self.root / "linked.pub"
        link.symlink_to(self.public)
        self.config["user.signingkey"] = str(link)
        with self.assertRaisesRegex(RuntimeError, "symlink"):
            self.check_paths()

    def test_symlinked_parent_is_refused(self):
        link = self.root / "linked-directory"
        link.symlink_to(self.root, target_is_directory=True)
        self.config["user.signingkey"] = str(link / self.public.name)
        with self.assertRaisesRegex(RuntimeError, "symlink"):
            self.check_paths()

    def test_non_public_relative_and_inline_keys_are_refused(self):
        for key in (str(self.root / "owner"), "relative.pub", "key::not-key-material"):
            with self.subTest(key=key):
                self.config["user.signingkey"] = key
                with self.assertRaisesRegex(RuntimeError, "absolute public .pub path"):
                    self.check_paths()

    def test_missing_key_file_is_refused(self):
        self.config["user.signingkey"] = str(self.root / "missing.pub")
        with self.assertRaisesRegex(RuntimeError, "regular public key file"):
            self.check_paths()

    def test_owner_supplied_allowed_signers_path_is_required(self):
        self.config.pop("gpg.ssh.allowedSignersFile")
        with self.assertRaisesRegex(RuntimeError, "owner-supplied allowed-signers"):
            self.check_paths()

    def test_invalid_allowed_signers_paths_are_refused(self):
        link = self.root / "linked_signers"
        link.symlink_to(self.allowed)
        for path in ("relative_signers", str(link), str(self.root / "missing_signers"), str(self.root)):
            with self.subTest(path=path):
                self.config["gpg.ssh.allowedSignersFile"] = path
                with self.assertRaisesRegex(RuntimeError, "allowed-signers"):
                    self.check_paths()

    def test_verification_passes_owner_supplied_path_to_git(self):
        values = self.check_paths()
        self.assertEqual(values["verify_config"], [
            "-c", "gpg.format=ssh", "-c", "gpg.ssh.allowedSignersFile=" + str(self.allowed)])
        tree = ast.parse(self.source)
        verification = [node for node in ast.walk(tree)
                        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
                        and node.func.id == "git"
                        and any(isinstance(arg, ast.Constant) and arg.value == "verify-commit"
                                for arg in node.args)]
        self.assertEqual(len(verification), 2)
        for call in verification:
            self.assertTrue(any(isinstance(arg, ast.Starred)
                                and isinstance(arg.value, ast.Name) and arg.value.id == "verify_config"
                                for arg in call.args))
        self.assertIn('"user.signingkey=" + key', self.source)
        self.assertNotIn("public_path.read_", self.source)
        self.assertNotIn("allowed.write_", self.source)


class DirectionKeyPathTests(PendingKeyPathTests):
    script = "sign_owner_decisions_20261119.py"


if __name__ == "__main__":
    program = unittest.main(verbosity=2, exit=False)
    result = program.result
    if result.wasSuccessful():
        print(f"KEY-PATH CONTRACT TESTS: {result.testsRun} passed; isolated checks only, SIGN never invoked")
    sys.exit(0 if result.wasSuccessful() else 1)
