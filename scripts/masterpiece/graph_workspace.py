"""Read-only Git-visible workspace identity and exact proposed changes; not a sandbox."""
import base64
import hashlib
import os
from pathlib import Path
import stat
import subprocess
import unicodedata

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece.graph_tasks import exact_path

ENV = {"PATH": "/usr/bin:/bin", "LC_ALL": "C", "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": "/dev/null"}


def git(root, *args):
    result = subprocess.run(["/usr/bin/git", "--no-optional-locks", "-c", "core.fsmonitor=false",
                             "-c", "core.untrackedCache=false", "-c", "core.excludesFile=/dev/null",
                             "-C", str(root), *args], env=ENV, capture_output=True, timeout=None)
    if result.returncode:
        raise graph.GraphError(f"workspace Git observation failed: {args[0]}")
    return result.stdout


def normalized(value):
    return unicodedata.normalize("NFC", value).casefold()


def canonical_path(root, relative):
    exact_path(relative, root, graph.GraphError)
    parent = root
    for part in Path(relative).parts:
        if parent.exists():
            aliases = [entry.name for entry in parent.iterdir() if normalized(entry.name) == normalized(part)]
            if aliases and aliases != [part]:
                raise graph.GraphError("case/Unicode alias in proposed write path")
        parent = parent / part
    if parent.exists() and parent.stat().st_nlink != 1:
        raise graph.GraphError("hardlinked proposed write target")
    return relative


def identity(path, algorithm="sha1"):
    if not path.exists() and not path.is_symlink():
        return None
    before = path.lstat()
    if stat.S_ISLNK(before.st_mode):
        return {"kind": "symlink", "target": os.readlink(path)}
    if not stat.S_ISREG(before.st_mode):
        raise graph.GraphError("unsupported workspace file type")
    sha, blob = hashlib.sha256(), hashlib.new(algorithm)
    blob.update(f"blob {before.st_size}\0".encode())
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
        opened = os.fstat(stream.fileno())
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            sha.update(chunk)
            blob.update(chunk)
        after = os.fstat(stream.fileno())
    stable = lambda item: (item.st_dev, item.st_ino, item.st_size, item.st_mtime_ns, item.st_ctime_ns, item.st_mode, item.st_nlink)
    if len({stable(before), stable(opened), stable(after), stable(path.lstat())}) != 1:
        raise graph.GraphError("workspace file changed during observation")
    return {"kind": "file", "mode": stat.S_IMODE(before.st_mode), "size": before.st_size,
            "sha256": sha.hexdigest(), "git_blob": blob.hexdigest()}


def git_path(root, name):
    value = Path(git(root, "rev-parse", "--git-path", name).decode().strip())
    return (value if value.is_absolute() else root / value).resolve()


def metadata(root):
    top = Path(git(root, "rev-parse", "--show-toplevel").decode().strip()).resolve()
    if top != root:
        raise graph.GraphError("workspace root must be the actual repository root")
    directory = Path(git(root, "rev-parse", "--absolute-git-dir").decode().strip()).resolve()
    common = Path(git(root, "rev-parse", "--git-common-dir").decode().strip())
    common = (common if common.is_absolute() else root / common).resolve()
    paths = {"index": git_path(root, "index"), "exclude": git_path(root, "info/exclude"),
             "config": common / "config", "worktree_config": directory / "config.worktree"}
    return {"git_dir": str(directory), "common_dir": str(common), "paths": {key: str(path) for key, path in paths.items()},
            "inputs": {key: identity(path) for key, path in paths.items()},
            "head": git(root, "rev-parse", "HEAD").decode().strip(),
            "branch": git(root, "rev-parse", "--abbrev-ref", "HEAD").decode().strip(),
            "stage_sha256": hashlib.sha256(git(root, "ls-files", "--stage", "-z")).hexdigest(),
            "config_sha256": hashlib.sha256(git(root, "config", "--null", "--list")).hexdigest(),
            "object_format": git(root, "rev-parse", "--show-object-format").decode().strip()}


def tree(root, algorithm):
    stage = {}
    for record in git(root, "ls-files", "--stage", "-z").split(b"\0"):
        if not record:
            continue
        header, path = record.split(b"\t", 1)
        mode, oid, level = header.decode().split()
        if mode == "160000" or level != "0":
            raise graph.GraphError("submodules/unmerged index require a dedicated workspace adapter")
        stage[path.decode()] = (mode, oid)
    committed = {}
    for record in git(root, "ls-tree", "-rz", "HEAD").split(b"\0"):
        if record:
            header, path = record.split(b"\t", 1)
            mode, _, oid = header.decode().split()
            committed[path.decode()] = (mode, oid)
    names = set(stage) | {path.decode() for path in git(root, "ls-files", "--others", "--exclude-standard", "-z").split(b"\0") if path}
    aliases, files, dirty = set(), {}, []
    for name in sorted(names):
        path = root / name
        if Path(name).is_absolute() or ".." in Path(name).parts or any(parent.is_symlink() for parent in path.parents if parent != root and root in parent.parents):
            raise graph.GraphError("unsafe Git-visible path")
        if normalized(name) in aliases:
            raise graph.GraphError("case/Unicode alias in workspace inventory")
        aliases.add(normalized(name))
        files[name] = identity(path, algorithm)
        expected = stage.get(name)
        item = files[name]
        mode = "100755" if item and item.get("mode", 0) & 0o111 else "100644"
        if (expected is None or expected != committed.get(name) or item is None or item.get("kind") != "file"
                or (mode, item.get("git_blob")) != expected):
            dirty.append(name)
    return files, dirty


def snapshot(root):
    root = Path(root).resolve()
    before = metadata(root)
    controls = ignore_inputs(root, before["object_format"])
    files, dirty = tree(root, before["object_format"])
    second, second_dirty = tree(root, before["object_format"])
    if (files != second or dirty != second_dirty or controls != ignore_inputs(root, before["object_format"])
            or before != metadata(root)):
        raise graph.GraphError("workspace changed during baseline capture")
    return {"schema_version": 1, "root": str(root), "git": before, "files": files,
            "dirty_paths": dirty, "ignore_inputs": controls}


def ignore_inputs(root, algorithm):
    """Ignore files remain control inputs even when they exclude themselves."""
    patterns = ("--", ":(icase).gitignore", ":(glob,icase)**/.gitignore")
    names = set()
    for flags in (("--cached", "--others", "--exclude-standard"), ("--others", "--ignored", "--exclude-standard")):
        names.update(path.decode() for path in git(root, "ls-files", "-z", *flags, *patterns).split(b"\0") if path)
    controls = {}
    for name in sorted(names):
        # Git reports ignored embedded repositories as directory markers even
        # with file pathspecs. Their inner rules cannot affect the outer index.
        if name.endswith("/"):
            continue
        path = root / name
        if (Path(name).is_absolute() or ".." in Path(name).parts or path.name != ".gitignore"
                or any(parent.is_symlink() for parent in path.parents if parent != root and root in parent.parents)
                or path.is_symlink()):
            raise graph.GraphError("unsafe repository ignore-control path")
        controls[name] = identity(path, algorithm)
    return controls


def ignored(root, path):
    result = subprocess.run(["/usr/bin/git", "--no-optional-locks", "-c", "core.excludesFile=/dev/null",
                             "-C", str(root), "check-ignore", "--no-index", "-q", "--", path],
                            env=ENV, capture_output=True, timeout=None)
    if result.returncode not in (0, 1):
        raise graph.GraphError("cannot establish intended path visibility")
    return result.returncode == 0


def protected(path):
    return (".git" in Path(path).parts or Path(path).name in {".gitignore", ".gitmodules", ".gitattributes"}
            or path in {"apps/portal/src/integrations/supabase/types.ts", "apps/portal/src/integrations/supabase/client.ts", "supabase/config.toml"}
            or path.startswith("packages/dart-sdk/") or path.endswith("/openapi.json"))


ORDINARY_FILE_BYTES = 2 * 1024 * 1024
GENERATED_FILE_BYTES = 16 * 1024 * 1024
# Closed per-path exception: only the canonical compact product catalogues may
# exceed the ordinary bound. No prefix, glob or caller-supplied path widens it.
CATALOGUE_FILE_BYTES = 8 * 1024 * 1024
CATALOGUE_PATHS = frozenset({"docs/product/PRODUCT_DEVELOPMENT_TASKS.json",
                             "docs/product/PRODUCT_TASK_BOUNDARIES.json"})


def file_bound(path=None, *, generated=False):
    """Finite per-file byte bound: generated > closed catalogue path > ordinary."""
    if generated:
        return GENERATED_FILE_BYTES
    return CATALOGUE_FILE_BYTES if path in CATALOGUE_PATHS else ORDINARY_FILE_BYTES


def encoded_bound(path=None, *, generated=False):
    """Exact canonical base64 length ceiling for one bounded file image."""
    return 4 * -(-file_bound(path, generated=generated) // 3)


def after_identity(content, before, algorithm, *, generated=False, path=None):
    if content is None:
        return None
    if not isinstance(content, bytes) or len(content) > file_bound(path, generated=generated):
        raise graph.GraphError("prospective file requires bounded bytes or explicit deletion")
    return {"kind": "file", "mode": before["mode"] if before else 0o644, "size": len(content),
            "sha256": hashlib.sha256(content).hexdigest(),
            "git_blob": hashlib.new(algorithm, f"blob {len(content)}\0".encode() + content).hexdigest()}


def propose(baseline, intended_paths, changes, *, restore_modes=None, generation=None):
    """changes maps exact paths to prospective bytes or None (deletion). No writes."""
    root = Path(baseline["root"])
    if (not changes or not isinstance(changes, dict) or not isinstance(intended_paths, list) or not intended_paths
            or any(not isinstance(path, str) for path in intended_paths) or len(intended_paths) != len(set(intended_paths))):
        raise graph.GraphError("explicit unique intended scope and nonempty delta required")
    if restore_modes is not None and (set(restore_modes) != set(changes)
            or any(type(mode) is not int or not 0 <= mode <= 0o7777 for mode in restore_modes.values())):
        raise graph.GraphError("explicit inverse modes must match the exact recovery paths")
    generated_paths = set()
    if generation is not None:
        from scripts.masterpiece import graph_generated
        request, output = graph_generated.proof(generation)
        generated_paths = {item["path"] for item in output["changes"] if graph_generated.generated_path(item["path"])}
    result = []
    for path, content in sorted(changes.items()):
        canonical_path(root, path)
        if path not in intended_paths or protected(path) and path not in generated_paths or ignored(root, path):
            raise graph.GraphError("proposed write is outside admissible task scope")
        before = baseline["files"].get(path)
        if before and before["kind"] != "file":
            raise graph.GraphError("proposed target is not a regular file")
        original = None
        if before is not None:
            with os.fdopen(os.open(root / path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
                original = stream.read(file_bound(path, generated=path in generated_paths) + 1)
            if after_identity(original, before, baseline["git"]["object_format"], generated=path in generated_paths, path=path) != before:
                raise graph.GraphError("original bytes changed during proposal capture")
        after = after_identity(content, before, baseline["git"]["object_format"], generated=path in generated_paths, path=path)
        if restore_modes is not None and after is not None:
            after["mode"] = restore_modes[path]
        if before == after:
            raise graph.GraphError("proposal contains no-op or absent deletion")
        result.append({"path": path, "before": before, "after": after,
                       "before_base64": None if original is None else base64.b64encode(original).decode(),
                       **({"after_mode": restore_modes[path]} if restore_modes is not None else {}),
                       "after_base64": None if content is None else base64.b64encode(content).decode(),
                       "dirty_preservation_review_required": path in baseline["dirty_paths"]})
    if baseline != snapshot(root):
        raise graph.GraphError("review baseline already changed; do not silently replace it")
    capsule = {"schema_version": 2 if restore_modes is not None else 1, "baseline_sha256": graph.digest(baseline), "changes": result,
            "implementation_authority": False, "completion_authority": False}
    if generation is not None:
        capsule["generation"] = generation
        graph_generated.validate_capsule(baseline, capsule)
    return capsule


def compare(baseline, proposal, current):
    if (set(proposal) != {"schema_version", "baseline_sha256", "changes", "implementation_authority", "completion_authority"} | ({"generation"} if "generation" in proposal else set())
            or type(proposal["schema_version"]) is not int or proposal["schema_version"] not in (1, 2)
            or proposal["baseline_sha256"] != graph.digest(baseline)
            or proposal["implementation_authority"] is not False or proposal["completion_authority"] is not False
            or not isinstance(proposal["changes"], list) or not proposal["changes"]):
        raise graph.GraphError("invalid proposal; no self-declared implementation or completion authority")
    generated_paths = set()
    if "generation" in proposal:
        from scripts.masterpiece import graph_generated
        generated_paths = graph_generated.validate_capsule(baseline, proposal)
    changes = {}
    for change in proposal["changes"]:
        required = {"path", "before", "after", "after_base64", "dirty_preservation_review_required"}
        if proposal["schema_version"] == 2:
            required |= {"before_base64", "after_mode"}
        if not isinstance(change, dict) or set(change) not in (required, required | {"before_base64"}):
            raise graph.GraphError("invalid exact change record")
        path = change["path"]
        canonical_path(Path(baseline["root"]), path)
        if protected(path) and path not in generated_paths:
            raise graph.GraphError("protected proposed target")
        if path in changes or change["before"] != baseline["files"].get(path):
            raise graph.GraphError("duplicate path or changed before image")
        after = change["after"]
        data = None if change["after_base64"] is None else base64.b64decode(change["after_base64"], validate=True)
        expected = after_identity(data, change["before"], baseline["git"]["object_format"], generated=path in generated_paths, path=path)
        if proposal["schema_version"] == 2:
            mode = change["after_mode"]
            if type(mode) is not int or not 0 <= mode <= 0o7777:
                raise graph.GraphError("invalid inverse mode")
            if expected is not None:
                expected["mode"] = mode
        if "before_base64" in change:
            original = None if change["before_base64"] is None else base64.b64decode(change["before_base64"], validate=True)
            if after_identity(original, change["before"], baseline["git"]["object_format"], generated=path in generated_paths, path=path) != change["before"]:
                raise graph.GraphError("retained original bytes differ from before identity")
        if after != expected or after == change["before"]:
            raise graph.GraphError("prospective content digest mismatch")
        if (type(change["dirty_preservation_review_required"]) is not bool
                or change["dirty_preservation_review_required"] != (path in baseline["dirty_paths"])):
            raise graph.GraphError("dirty-target preservation review requirement altered")
        changes[path] = change
    violations, pending, applied = [], [], []
    if (baseline["root"] != current["root"] or baseline["git"] != current["git"]
            or baseline["ignore_inputs"] != current["ignore_inputs"]):
        violations.append("Git/root/index/ignore authority changed")
    for path in sorted(set(baseline["files"]) | set(current["files"]) | set(changes)):
        before, actual = baseline["files"].get(path), current["files"].get(path)
        if path not in changes:
            if before != actual:
                violations.append(path)
        elif actual == changes[path]["after"]:
            applied.append(path)
        elif actual == before:
            pending.append(path)
        else:
            violations.append(path)
    return {"state": "DIVERGED" if violations else "MATCHES_PROPOSAL" if not pending else "PARTIALLY_APPLIED" if applied else "NOT_APPLIED",
            "violations": violations, "pending": pending, "applied": applied,
            "dirty_preservation_review_required": [item["path"] for item in changes.values() if item["dirty_preservation_review_required"]],
            "implementation_authority": False, "completion_authority": False}
