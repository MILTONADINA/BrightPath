"""Source-bound Git/GitHub handoff for a reviewed graph effect.

Remote mutations are write-ahead journaled. An uncertain push or PR creation
must be reconciled by authenticated reads before another write is possible.
This module never treats a local check, branch, or draft PR as release evidence.
"""
from __future__ import annotations

import argparse
import base64
from contextlib import nullcontext
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import uuid
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_completion as completion
from scripts.masterpiece import graph_execution as execution
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_repairs as repairs
from scripts.masterpiece import graph_scope_policy as policy
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_workspace as workspace

REPOSITORY = "MILTONADINA/BrightPath"
REPOSITORY_ID = 1067021582
MANIFEST = ".github/brightpath-pr-contract.json"
SPEC = "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
WORKFLOW = ".github/workflows/code-quality-gates.yml"
JOB_NAME = "Local gates (mirror of scripts/ci-local-gates.sh)"
STEP_NAME = "Run the gate script"
SOURCE_COMMAND = "semgrep --version\nbash scripts/ci-local-gates.sh\n"
FINAL_CHECKS = frozenset({
    "Local gates (mirror of scripts/ci-local-gates.sh)", "Edge functions (Deno)",
    "OpenAPI spec freshness", "God-file line limits", "No unbounded Prisma queries",
    "sast-semgrep", "Secret & Credential Scanning", "Scan for secrets",
    "Enforcement machinery",
})
PR_STATUS = "PR specification contract"
SHA = re.compile(r"[0-9a-f]{40}\Z")
BRANCH = re.compile(r"(?:feature|fix|chore|release)/[a-z0-9][a-z0-9._/-]*\Z")
JOURNAL = "graph-git-publication.json"
ENV = {"PATH": "/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin", "LC_ALL": "C",
       "GIT_CONFIG_NOSYSTEM": "1", "GIT_TERMINAL_PROMPT": "0", "GH_PROMPT_DISABLED": "1",
       **{key: os.environ[key] for key in ("HOME", "XDG_CONFIG_HOME", "GH_HOST", "GH_TOKEN",
                                           "GITHUB_TOKEN", "SSH_AUTH_SOCK") if key in os.environ}}


def tracked_command(args, *, env, operation):
    """Wait without an elapsed-time verdict; cancellation leaves journaled effects uncertain."""
    process = subprocess.Popen(args, env=env, stdin=subprocess.DEVNULL,
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        while True:
            try:
                stdout, stderr = process.communicate(timeout=30)
                return process.returncode, stdout, stderr
            except subprocess.TimeoutExpired:
                print("publication command still running: " + operation, file=sys.stderr, flush=True)
    except KeyboardInterrupt:
        process.terminate()
        try:
            process.communicate(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.communicate()
        raise


def require_sha(value, label):
    if not isinstance(value, str) or not SHA.fullmatch(value):
        raise graph.GraphError("invalid " + label)
    return value


def encoded(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
                      allow_nan=False).encode()


def execution_input_path(path):
    name = path.rsplit("/", 1)[-1]
    return (path == WORKFLOW or path.startswith(("scripts/", ".claude/semgrep/", ".github/workflows/"))
            or path in {"AGENTS.md", "CLAUDE.md", "CONTRIBUTING.md",
                        ".cursor/rules/brightpath-masterpiece.mdc",
                        "docs/architecture/MASTERPIECE_WORKFLOW.md", "docs/ops/BRANCHING_STRATEGY.md"}
            or any(part.lower() in {"test", "tests", "__tests__", "spec", "specs", "e2e"}
                   for part in path.split("/"))
            or bool(re.search(r"(?:^|[._-])(?:test|spec)\.[^.]+$", name, re.I))
            or bool(re.search(r"(?:lock|baseline)(?:\.|$)", name, re.I))
            or bool(re.fullmatch(r"(?:package\.json|pnpm-workspace\.yaml|tsconfig[^/]*\.json|.*\.config\.[^.]+|Dockerfile)", name, re.I)))


def fingerprint(phase, plan):
    return " ".join(("BRIGHTPATH-CONFORMANCE/v3", phase.upper(),
        "clauses=" + ",".join(sorted(plan["clauses"])),
        "test=" + plan["proof"]["test_path"] + "#" + plan["proof"]["test_name"],
        "test_blob=" + plan["proof"]["test_blob_sha"],
        "expected_failure=" + plan["proof"]["expected_failure_sha256"],
        "mutation=" + plan["mutation"]["digest"],
        "command=" + plan["source"]["command_sha256"],
        "closure=" + plan["source"]["input_closure_sha256"]))


class Git:
    def __init__(self, root):
        self.root = Path(root).resolve()

    def run(self, *args, env=None):
        status, stdout, stderr = tracked_command(
            ["/usr/bin/git", "--no-optional-locks", "-c", "core.hooksPath=/dev/null",
             "-c", "core.fsmonitor=false", "-c", "core.untrackedCache=false",
             "-C", str(self.root), *args], env={**ENV, **(env or {})}, operation="git " + args[0])
        if status:
            raise graph.GraphError("Git operation failed: " + args[0] + ": " + stderr.decode(errors="replace")[:600])
        return stdout.decode()

    def head(self):
        return require_sha(self.run("rev-parse", "HEAD").strip(), "Git HEAD")

    def tree(self, commit="HEAD"):
        return require_sha(self.run("rev-parse", commit + "^{tree}").strip(), "Git tree")

    def branch(self):
        return self.run("symbolic-ref", "--short", "HEAD").strip()

    def origin(self):
        return self.run("remote", "get-url", "origin").strip()

    def clean_index(self):
        return not self.run("diff", "--cached", "--name-only")

    def index_tree(self):
        return require_sha(self.run("write-tree").strip(), "current index tree")

    def dirty(self):
        raw = self.run("status", "--porcelain=v1", "--untracked-files=all", "-z")
        # NUL survives decode; porcelain rename records are separately refused.
        result = []
        for item in raw.split("\0"):
            if item:
                if len(item) < 4 or item[0:2] == "??" and item[3:] == "":
                    raise graph.GraphError("invalid Git status record")
                result.append(item[3:])
        return result

    def fetch_dev(self):
        self.run("fetch", "--no-tags", "origin", "refs/heads/dev")
        return require_sha(self.run("rev-parse", "FETCH_HEAD").strip(), "fetched dev")

    def switch_new(self, branch, base):
        if not BRANCH.fullmatch(branch):
            raise graph.GraphError("protected or invalid branch creation refused")
        self.run("switch", "-c", branch, base)

    def local_ref(self, branch):
        value = self.run("for-each-ref", "--format=%(objectname)", "refs/heads/" + branch).strip()
        return require_sha(value, "local branch head") if value else None

    def preview_tree(self, directory, parent, paths):
        descriptor, name = tempfile.mkstemp(prefix="publication-index-", dir=directory)
        os.close(descriptor)
        os.unlink(name)
        try:
            env = {"GIT_INDEX_FILE": name}
            self.run("read-tree", parent, env=env)
            self.run("add", "-A", "--", *paths, env=env)
            tree = self.run("write-tree", env=env).strip()
            changed = self.run("diff-tree", "--no-commit-id", "--name-only", "-r", parent, tree).splitlines()
            if sorted(changed) != sorted(paths):
                raise graph.GraphError("commit tree differs from reviewed exact paths")
            return require_sha(tree, "prepared tree")
        finally:
            if os.path.exists(name):
                os.unlink(name)

    def tree_entries(self, tree):
        result = {}
        for item in self.run("ls-tree", "-rz", tree).split("\0"):
            if not item:
                continue
            header, path = item.split("\t", 1)
            mode, kind, sha = header.split(" ")
            if kind != "blob" or path in result:
                raise graph.GraphError("non-file or duplicate Git tree entry")
            result[path] = {"path": path, "mode": mode, "type": kind, "sha": require_sha(sha, "tree blob")}
        return result

    def prepare_commit(self, directory, paths, message):
        parent = self.head()
        tree = self.preview_tree(directory, parent, paths)
        commit = require_sha(self.run("commit-tree", tree, "-p", parent, "-m", message).strip(), "prepared commit")
        return {"parent": parent, "tree": tree, "head": commit, "paths": sorted(paths)}

    def install_commit(self, branch, intent):
        if not BRANCH.fullmatch(branch):
            raise graph.GraphError("protected or invalid branch commit refused")
        self.run("update-ref", "refs/heads/" + branch, intent["head"], intent["parent"])
        self.run("reset", "--mixed", intent["head"])

    def ancestor(self, older, newer):
        require_sha(older, "ancestry base")
        require_sha(newer, "ancestry head")
        self.run("merge-base", "--is-ancestor", older, newer)
        return True

    def push(self, branch, sha, expected):
        # Exact expected-ref lease plus preverified fast-forward: no takeover or
        # non-fast-forward transition even if another writer races the pre-read.
        if not BRANCH.fullmatch(branch):
            raise graph.GraphError("protected or invalid branch push refused")
        require_sha(sha, "non-force push target")
        if expected is not None:
            require_sha(expected, "expected remote head")
            self.ancestor(expected, sha)
        remote_ref = "refs/heads/" + branch
        self.run("push", "--force-with-lease=" + remote_ref + ":" + (expected or ""),
                 "origin", sha + ":" + remote_ref)


class GitHub:
    def __init__(self):
        self.repo = REPOSITORY

    def api(self, method, path, fields=None):
        cmd = ["gh", "api", "--method", method, path]
        for key, value in (fields or {}).items():
            cmd.extend(["-f", key + "=" + str(value)])
        status, stdout, _ = tracked_command(cmd, env=ENV, operation="GitHub " + method + " " + path)
        if status:
            raise graph.GraphError("GitHub observation/write failed: " + method + " " + path)
        try:
            return graph.strict_json(stdout)
        except (ValueError, UnicodeError) as error:
            raise graph.GraphError("invalid GitHub JSON response") from error

    def repository(self):
        value = self.api("GET", "repos/" + self.repo)
        if value.get("full_name") != self.repo or value.get("id") != REPOSITORY_ID:
            raise graph.GraphError("GitHub repository identity changed")
        return value

    def branch(self, name):
        # A 404 is an expected absence, but every other error fails closed.
        status, stdout, stderr = tracked_command(
            ["gh", "api", "--method", "GET", "repos/" + self.repo + "/branches/" + quote(name, safe="")],
            env=ENV, operation="GitHub branch observation")
        if status:
            if b"HTTP 404" in stderr or b"Not Found" in stderr:
                return None
            raise graph.GraphError("GitHub branch observation failed")
        value = graph.strict_json(stdout)
        if value.get("name") != name:
            raise graph.GraphError("GitHub branch identity changed")
        require_sha(value.get("commit", {}).get("sha"), "remote branch head")
        return value

    def pulls(self, branch):
        value = self.api("GET", "repos/" + self.repo + "/pulls?state=all&head="
                         + quote("MILTONADINA:" + branch, safe="") + "&per_page=100")
        if not isinstance(value, list) or len(value) >= 100:
            raise graph.GraphError("invalid PR inventory")
        return [item for item in value if item.get("head", {}).get("ref") == branch]

    def actor(self):
        value = self.api("GET", "user")
        if (not isinstance(value, dict) or type(value.get("id")) is not int
                or not isinstance(value.get("login"), str) or not value["login"]):
            raise graph.GraphError("authenticated GitHub actor is unavailable")
        return {"id": value["id"], "login": value["login"]}

    def create_pr(self, branch, title, marker):
        cmd = ["gh", "api", "--method", "POST", "repos/" + self.repo + "/pulls",
               "-f", "head=" + branch, "-f", "base=dev", "-f", "title=" + title,
               "-f", "body=" + marker + "\n\nDraft graph publication; review and hosted checks remain required.",
               "-F", "draft=true"]
        status, stdout, _ = tracked_command(cmd, env=ENV, operation="GitHub draft PR creation")
        if status:
            raise graph.GraphError("GitHub draft PR creation failed")
        return graph.strict_json(stdout)

    def hosted(self, run_id, head, base, pr_number, branch, outcome, workflow_id, expected_line, opposite_line):
        if type(run_id) is not int or run_id <= 0:
            raise graph.GraphError("invalid hosted run id")
        prefix = "repos/" + self.repo + "/actions/runs/" + str(run_id)
        run = self.api("GET", prefix)
        jobs = self.api("GET", prefix + "/jobs?per_page=100")
        suite = self.api("GET", "repos/" + self.repo + "/check-suites/" + str(run.get("check_suite_id")))
        linked = run.get("pull_requests")
        associated = suite.get("pull_requests")
        def exact_pr(rows):
            return (isinstance(rows, list) and len(rows) == 1 and rows[0].get("number") == pr_number
                    and rows[0].get("base", {}).get("ref") == "dev"
                    and rows[0].get("base", {}).get("sha") == base
                    and rows[0].get("base", {}).get("repo", {}).get("id") == REPOSITORY_ID
                    and rows[0].get("head", {}).get("ref") == branch
                    and rows[0].get("head", {}).get("sha") == head
                    and rows[0].get("head", {}).get("repo", {}).get("id") == REPOSITORY_ID)
        if (run.get("id") != run_id or run.get("head_sha") != head or run.get("event") != "pull_request"
                or run.get("status") != "completed" or run.get("conclusion") != outcome
                or run.get("workflow_id") != workflow_id
                or run.get("path") != WORKFLOW or run.get("head_branch") is None
                or run.get("repository", {}).get("id") != REPOSITORY_ID
                or not exact_pr(linked)
                or suite.get("id") != run.get("check_suite_id")
                or suite.get("head_sha") != head or suite.get("status") != "completed"
                or suite.get("conclusion") != outcome or suite.get("app", {}).get("id") != 15368
                or suite.get("app", {}).get("slug") != "github-actions"
                or not exact_pr(associated)
                or not isinstance(jobs.get("jobs"), list)):
            raise graph.GraphError("hosted run is not authenticated to this PR/head/outcome")
        matches = [job for job in jobs["jobs"] if job.get("name") == JOB_NAME and job.get("head_sha") == head]
        if (len(matches) != 1 or matches[0].get("conclusion") != outcome
                or matches[0].get("run_id") != run_id or matches[0].get("status") != "completed"):
            raise graph.GraphError("canonical hosted job missing or ambiguous")
        steps = [s for s in matches[0].get("steps", []) if s.get("name") == STEP_NAME]
        if len(steps) != 1 or steps[0].get("conclusion") != outcome or steps[0].get("status") != "completed":
            raise graph.GraphError("canonical hosted step missing or ambiguous")
        if run.get("head_repository", {}).get("id") != REPOSITORY_ID:
            raise graph.GraphError("hosted run repository changed")
        status, stdout, _ = tracked_command(
            ["gh", "api", "--method", "GET", "repos/" + self.repo
             + "/actions/jobs/" + str(matches[0]["id"]) + "/logs"],
            env=ENV, operation="GitHub hosted log observation")
        if status or len(stdout) > 16 * 1024 * 1024:
            raise graph.GraphError("hosted job log is unavailable or unbounded")
        try:
            lines = stdout.decode("utf-8").splitlines()
        except UnicodeError as error:
            raise graph.GraphError("hosted job log is not UTF-8") from error
        timestamp = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\s+")
        if (sum(timestamp.sub("", line) == expected_line for line in lines) != 1
                or any(opposite_line in line for line in lines)):
            raise graph.GraphError("hosted job log lacks its exact v3 evidence fingerprint")
        return {"run_id": run_id, "job_id": matches[0]["id"], "check_suite_id": run["check_suite_id"],
                "head_sha": head, "base_sha": base, "conclusion": outcome,
                "workflow_id": run["workflow_id"]}

    def final_checks(self, head, base, branch, pr_number):
        value = self.api("GET", "repos/" + self.repo + "/commits/" + head + "/check-runs?per_page=100")
        rows = value.get("check_runs") if isinstance(value, dict) else None
        if not isinstance(rows, list) or value.get("total_count") != len(rows):
            raise graph.GraphError("final hosted check inventory is incomplete")
        selected = {}
        for row in rows:
            if row.get("name") not in FINAL_CHECKS:
                continue
            name = row["name"]
            if (name in selected or row.get("head_sha") != head or row.get("status") != "completed"
                    or row.get("conclusion") != "success" or row.get("app", {}).get("id") != 15368):
                raise graph.GraphError("required hosted check is duplicate, stale or unsuccessful")
            suite = self.api("GET", "repos/" + self.repo + "/check-suites/" + str(row.get("check_suite", {}).get("id")))
            associations = suite.get("pull_requests")
            if (suite.get("head_sha") != head or suite.get("app", {}).get("id") != 15368
                    or suite.get("app", {}).get("slug") != "github-actions"
                    or not isinstance(associations, list) or len(associations) != 1
                    or associations[0].get("number") != pr_number
                    or associations[0].get("head", {}).get("sha") != head
                    or associations[0].get("head", {}).get("ref") != branch
                    or associations[0].get("head", {}).get("repo", {}).get("id") != REPOSITORY_ID
                    or associations[0].get("base", {}).get("ref") != "dev"
                    or associations[0].get("base", {}).get("sha") != base
                    or associations[0].get("base", {}).get("repo", {}).get("id") != REPOSITORY_ID):
                raise graph.GraphError("required check suite is not associated with this PR")
            selected[name] = {"name": name, "check_run_id": row["id"],
                              "check_suite_id": suite["id"], "head_sha": head,
                              "conclusion": "success"}
        if set(selected) != FINAL_CHECKS:
            raise graph.GraphError("required hosted PR checks are missing")
        return [selected[name] for name in sorted(selected)]

    def attestation_status(self, head, pr):
        """The required PR contract is a dedicated App commit status, not a job."""
        variables = [self.api("GET", "repos/" + self.repo + "/actions/variables/" + name)
                     for name in ("PR_SPEC_APP_ID", "PR_SPEC_APP_SLUG")]
        try:
            app_id = int(variables[0]["value"])
            slug = variables[1]["value"]
        except (ValueError, KeyError, TypeError) as error:
            raise graph.GraphError("dedicated PR status App configuration is unavailable") from error
        if (app_id <= 0 or app_id == 15368 or not isinstance(slug, str)
                or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug)):
            raise graph.GraphError("invalid dedicated PR status App identity")
        app = self.api("GET", "apps/" + slug)
        if (app.get("id") != app_id or app.get("slug") != slug
                or app.get("owner", {}).get("id") != 106546372
                or app.get("owner", {}).get("login") != "MILTONADINA"):
            raise graph.GraphError("dedicated PR status App changed")
        bot_login = slug + "[bot]"
        bot = self.api("GET", "users/" + quote(bot_login, safe=""))
        if (bot.get("login") != bot_login or bot.get("type") != "Bot"
                or not isinstance(bot.get("id"), int)):
            raise graph.GraphError("dedicated PR status App bot changed")
        combined = self.api("GET", "repos/" + self.repo + "/commits/" + head + "/status")
        statuses = combined.get("statuses") if isinstance(combined, dict) else None
        matched = [status for status in statuses if isinstance(status, dict) and status.get("context") == PR_STATUS] if isinstance(statuses, list) else []
        if not isinstance(combined, dict) or combined.get("sha") != head or len(matched) != 1:
            raise graph.GraphError("exact PR attestation commit status is missing or ambiguous")
        status = matched[0]
        target = status.get("target_url")
        prefix = "https://github.com/" + self.repo + "/actions/runs/"
        try:
            status_time = datetime.fromisoformat(status["created_at"].replace("Z", "+00:00"))
            pr_time = datetime.fromisoformat(pr["updated_at"].replace("Z", "+00:00"))
            current_time = datetime.now(timezone.utc)
        except (KeyError, AttributeError, TypeError, ValueError) as error:
            raise graph.GraphError("PR status or edit time is invalid") from error
        if (status.get("state") != "success" or status.get("context") != PR_STATUS
                or status.get("description") != "Trusted route and machine receipt verified"
                or status.get("creator", {}).get("id") != bot["id"]
                or status.get("creator", {}).get("login") != bot_login
                or not isinstance(target, str) or not target.startswith(prefix)
                or not target[len(prefix):].isdigit()
                or status_time.tzinfo is None or pr_time.tzinfo is None
                or status_time < pr_time or status_time > current_time):
            raise graph.GraphError("PR status is stale, non-App, or not linked to the exact head")
        run_id = int(target[len(prefix):])
        run = self.api("GET", "repos/" + self.repo + "/actions/runs/" + str(run_id))
        if (run.get("id") != run_id or run.get("repository", {}).get("id") != REPOSITORY_ID
                or run.get("path") != ".github/workflows/pr-spec-contract.yml"
                or run.get("event") != "pull_request_target" or run.get("status") != "completed"
                or run.get("conclusion") != "success"):
            raise graph.GraphError("PR status target is not the trusted hosted validator run")
        return {"context": PR_STATUS, "app_id": app_id, "app_slug": slug,
                "bot_id": bot["id"], "head_sha": head,
                "state": "success", "status_id": status["id"], "run_id": run_id,
                "target_url": target, "created_at": status["created_at"]}


def _journal_path(directory):
    return runtime.checked_file(runtime.safe_directory(directory), JOURNAL)


def read(directory):
    path = _journal_path(directory)
    if not path.exists():
        return None
    if path.stat().st_size > 2 * 1024 * 1024:
        raise graph.GraphError("publication journal exceeds bound")
    value = graph.strict_json(path.read_bytes())
    if (not isinstance(value, dict) or set(value) != {"schema_version", "record", "sha256"}
            or value["schema_version"] != 1 or value["sha256"] != hashlib.sha256(encoded(value["record"])).hexdigest()):
        raise graph.GraphError("publication journal changed")
    record = value["record"]
    if (not isinstance(record, dict) or set(record) != {"id", "task", "handoff", "owner", "seq", "branch",
            "handoff_head", "base", "base_tree", "graph_sha256", "source_binding", "title", "actor",
            "phase", "effect", "attestation", "commits", "remote", "hosted", "pr", "pending", "generation"}
            or not BRANCH.fullmatch(record["branch"]) or record["branch"] in {"dev", "main"}
            or record["phase"] not in {"RESERVING", "BRANCH", "EFFECT", "RED", "RED_HOSTED",
                                     "GREEN", "GREEN_HOSTED", "ATTESTATION", "COMPLETE"}
            or not isinstance(record["commits"], dict) or not isinstance(record["remote"], dict)
            or not isinstance(record["hosted"], dict)):
        raise graph.GraphError("invalid publication journal")
    for field in ("base", "base_tree"):
        require_sha(record[field], field)
    return record


def write(directory, record):
    path = _journal_path(directory)
    raw = encoded({"schema_version": 1, "record": record,
                   "sha256": hashlib.sha256(encoded(record)).hexdigest()})
    if len(raw) > 2 * 1024 * 1024:
        raise graph.GraphError("publication journal exceeds bound")
    descriptor, temp = tempfile.mkstemp(prefix=".graph-publication-", dir=directory)
    try:
        with os.fdopen(descriptor, "wb") as stream:
            os.fchmod(stream.fileno(), 0o600)
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp, path)
        descriptor = os.open(directory, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(descriptor)
        finally:
            os.close(descriptor)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def _owned_handoff(directory, task, owner, handoff, seq):
    from scripts.masterpiece import graph_controller
    selected = graph_controller.next_work(directory)
    if (selected.get("action") != "RESUME_HANDOFF" or selected.get("node") != task
            or selected.get("handoff", {}).get("id") != handoff
            or selected["handoff"].get("owner") != owner or selected["handoff"].get("seq") != seq):
        raise graph.GraphError("publication requires the selected exact task handoff")
    with runtime.connect(directory) as db:
        record = handoffs.current_record(db)
    if (record is None or (record["id"], record["owner"], record["seq"], record["node"]) != (
            handoff, owner, seq, task)):
        raise graph.GraphError("retained publication handoff changed")
    return record


def effect_evidence(directory, task, scope_id, reservation):
    """Replay actual scope, joined checks, completion, and recovery generation."""
    value = graph.build()
    source = runtime.binding(value)
    with runtime.connect(directory) as db:
        row = next((r for r in scopes.rows(db) if r["id"] == scope_id), None)
        if row is None or row["closure"] is None or row["response"] is None:
            raise graph.GraphError("publication requires a closed reviewed scope")
        request = graph.strict_json(row["request"])
        proposal = request["proposal"]
        if (proposal["task"], proposal["owner"], proposal["handoff"], proposal["seq"],
                request["handoff_head"]) != (task, reservation["owner"], reservation["handoff"],
                                            reservation["seq"], reservation["handoff_head"]):
            raise graph.GraphError("reviewed scope belongs to a different publication handoff")
        active = handoffs.current_record(db)
        if (active is None or (active["id"], active["owner"], active["seq"], active["head_sha"]) != (
                reservation["handoff"], reservation["owner"], reservation["seq"], reservation["handoff_head"])):
            raise graph.GraphError("retained scope handoff is no longer active")
        if (proposal["task"] != task or not policy.review(
                graph.strict_json(row["response"]), request, row["request_sha"])):
            raise graph.GraphError("scope review or task changed")
        closure = graph.strict_json(row["closure"])
        applied = closure.get("application", closure.get("observed", {}).get("conformance", {})).get("state")
        if applied != "MATCHES_PROPOSAL":
            raise graph.GraphError("publication requires exact applied scope")
        matches = [item for item in execution.records(db) if item["base"]["scope"] == scope_id]
        if len(matches) != 1 or matches[0]["base"]["purpose"] != "IMPLEMENTATION":
            raise graph.GraphError("publication requires one joined implementation execution")
        run = matches[0]
        epoch = repairs.recovery_epoch(db)
    checks = execution.observe(directory, run["base"]["id"])["executions"][0]
    if (checks["state"] != "MATCHES_PROPOSAL" or checks["live_groups"]
            or {item["task"] for item in checks["checks"]} != set(run["base"]["checks"])):
        raise graph.GraphError("joined checks incomplete or source changed")
    attempts = {item["id"]: item for item in runtime.rows(directory)}
    for link in checks["checks"]:
        attempt = attempts.get(link["attempt"])
        if not attempt:
            raise graph.GraphError("joined check lacks current admitted receipt")
        if link["task"] == execution.PRODUCT_CHECK:
            from scripts.masterpiece import graph_product_execution as product
            admitted = product.admitted(directory, attempt, source)
        else:
            admitted = runtime.admitted(directory, attempt, source)
        if not admitted:
            raise graph.GraphError("joined check lacks current admitted receipt")
    current = completion.observe(directory, value)
    completed = [item for item in current["tasks"] if item["id"] == task
                 and item["state"] == "CURRENT_ENGINEERING_COMPLETION"]
    if len(completed) != 1 or current.get("binding") != source:
        raise graph.GraphError("independent per-AC completion is not current")
    changes = request["proposal"]["capsule"]["changes"]
    paths = [item["path"] for item in changes]
    if not paths or len(paths) != len(set(paths)):
        raise graph.GraphError("invalid exact scope paths")
    return {"task": task, "scope": scope_id, "request_sha256": row["request_sha"],
            "review_sha256": row["response_sha"], "closure_sha256": row["closure_sha"],
            "execution": run["base"]["id"], "execution_head": run["head"],
            "checks": checks["checks"], "completion": completed[0],
            "source_binding": source, "graph_sha256": graph.digest(value),
            "generation": epoch, "changes": changes}


def manifest_scope(directory, root, item, scope_id, manifest_bytes, *, applied):
    """Use the canonical independent scope record for these exact manifest bytes."""
    if not isinstance(scope_id, str) or not scope_id or scope_id == item["effect"]["evidence"]["scope"]:
        raise graph.GraphError("a separate manifest scope review is required")
    declared = graph.validate(graph.build())[0][item["task"]]["payload"]["write_paths"]
    if MANIFEST not in declared or not policy.engineering_path(MANIFEST):
        raise graph.GraphError("manifest path is not declared for this graph task")
    with runtime.connect(directory) as db:
        row = next((record for record in scopes.rows(db) if record["id"] == scope_id), None)
        if row is None or row["response"] is None:
            raise graph.GraphError("independent manifest scope review is missing")
        request = graph.strict_json(row["request"])
        response = graph.strict_json(row["response"])
        active = handoffs.current_record(db)
    proposal = request["proposal"]
    if (request["reviewer"] == item["owner"] or request["handoff_head"] != item["handoff_head"]
            or (proposal["task"], proposal["owner"], proposal["handoff"], proposal["seq"]) != (
                item["task"], item["owner"], item["handoff"], item["seq"])
            or proposal["graph_sha256"] != item["effect"]["evidence"]["graph_sha256"]
            or proposal["source_binding"] != item["effect"]["evidence"]["source_binding"]
            or active is None or (active["id"], active["owner"], active["seq"], active["head_sha"]) != (
                item["handoff"], item["owner"], item["seq"], item["handoff_head"])
            or "repair" in request or "recovery" in request
            or not policy.review(response, request, row["request_sha"])):
        raise graph.GraphError("manifest review authority or handoff changed")
    changes = proposal["capsule"]["changes"]
    if len(changes) != 1 or changes[0]["path"] != MANIFEST or changes[0]["after"] is None:
        raise graph.GraphError("manifest scope is not an exact one-path proposal")
    try:
        reviewed = base64.b64decode(changes[0]["after_base64"], validate=True)
    except (KeyError, ValueError) as error:
        raise graph.GraphError("reviewed manifest bytes are unavailable") from error
    if reviewed != manifest_bytes or hashlib.sha256(reviewed).hexdigest() != changes[0]["after"]["sha256"]:
        raise graph.GraphError("manifest bytes differ from independent reviewed proposal")
    if applied is False:
        if row["closure"] is not None or workspace.compare(proposal["baseline"], proposal["capsule"],
                                                            workspace.snapshot(root))["state"] != "NOT_APPLIED":
            raise graph.GraphError("manifest must be reviewed before its local write")
        if proposal["source_binding"] != runtime.binding(graph.build()):
            raise graph.GraphError("manifest review source binding changed")
    elif applied is None:
        if (row["closure"] is not None
                or workspace.compare(proposal["baseline"], proposal["capsule"],
                                     workspace.snapshot(root))["state"] != "MATCHES_PROPOSAL"):
            raise graph.GraphError("uncertain manifest write no longer matches reviewed proposal")
    else:
        closure = graph.strict_json(row["closure"]) if row["closure"] is not None else None
        if (closure is None or closure.get("application", {}).get("state") != "MATCHES_PROPOSAL"
                or workspace.identity(Path(root) / MANIFEST) != changes[0]["after"]):
            raise graph.GraphError("applied manifest scope must be closed before commit or push")
    return {"scope": scope_id, "request_sha256": row["request_sha"],
            "review_sha256": row["response_sha"], "closure_sha256": row["closure_sha"]}


def validate_manifest(manifest_bytes, item, root, github, git):
    """Prevalidate the complete committed v3 shape and local lineage inputs."""
    manifest = graph.strict_json(manifest_bytes)
    fields = {"schema", "clauses", "change_summary", "lifecycle", "source", "proof",
              "mutation", "red", "green"}
    plan = item["effect"]["contract_plan"]
    if (not isinstance(manifest, dict) or set(manifest) != fields
            or manifest["schema"] != "brightpath-conformance/v3"
            or any(manifest[field] != plan[field] for field in ("clauses", "proof", "source", "mutation"))):
        raise graph.GraphError("manifest is not the complete planned v3 contract")
    def substantive(value, minimum):
        return (isinstance(value, str) and len(value.strip()) >= minimum
                and not re.search(r"\b(?:tbd|todo|placeholder|example|dummy|n/a|none)\b|INV-AREA-000|replace-with",
                                  value, re.I))
    def reference(value, prefix="docs/"):
        if not isinstance(value, str):
            return False
        match = re.fullmatch(r"([^#]+)#([A-Za-z0-9][A-Za-z0-9._/-]*)", value)
        valid = bool(match and match[1].startswith(prefix) and match[1].endswith(".md")
                    and not match[1].startswith("/") and "\\" not in match[1]
                    and all(part not in {"", ".", ".."} for part in match[1].split("/")))
        if not valid:
            return False
        path, fragment = match.groups()
        if path not in green_entries:
            return False
        if path not in document_slugs:
            content = git.run("cat-file", "blob", green_entries[path]["sha"])
            counts = {}
            slugs = set()
            for heading in re.findall(r"^#{1,6}\s+(.+?)\s*#*\s*$", content, re.M):
                value = re.sub(r"<[^>]+>|[`*_~]", "", heading).lower()
                value = "".join(char for char in value if char.isalnum() or char.isspace() or char in "_-")
                value = re.sub(r"\s+", "-", value.strip())
                if value:
                    count = counts.get(value, 0)
                    counts[value] = count + 1
                    slugs.add(value if count == 0 else value + "-" + str(count))
            document_slugs[path] = slugs
        return fragment.lower() in document_slugs[path]
    if not substantive(manifest["change_summary"], 30):
        raise graph.GraphError("manifest change summary is missing or placeholder")
    for label, outcome in (("red", "failure"), ("green", "success")):
        claim = manifest[label]
        hosted = item["hosted"].get(label)
        commit = item["commits"].get(label)
        if (not isinstance(claim, dict) or set(claim) != {"run_id", "job_id", "check_suite_id",
                "head_sha", "base_sha", "conclusion"} or hosted is None or commit is None
                or claim != {"run_id": hosted["run_id"], "job_id": hosted["job_id"],
                             "check_suite_id": hosted["check_suite_id"], "head_sha": commit["head"],
                             "base_sha": item["base"], "conclusion": outcome}):
            raise graph.GraphError("manifest RED/GREEN claim is not the observed hosted lineage")
    if (manifest["red"]["run_id"] == manifest["green"]["run_id"]
            or manifest["red"]["job_id"] == manifest["green"]["job_id"]):
        raise graph.GraphError("manifest RED/GREEN runs and jobs must be distinct")
    lifecycle = manifest["lifecycle"]
    if (not isinstance(lifecycle, list) or len(lifecycle) != len(manifest["clauses"])
            or {entry.get("requirement") for entry in lifecycle if isinstance(entry, dict)} != set(manifest["clauses"])):
        raise graph.GraphError("manifest lifecycle is not exactly per-clause")
    green_entries = git.tree_entries(item["commits"]["green"]["tree"])
    if SPEC not in green_entries:
        raise graph.GraphError("GREEN tree lacks canonical platform specification")
    spec = git.run("cat-file", "blob", green_entries[SPEC]["sha"])
    document_slugs = {}
    mutation_paths = {file["path"] for file in manifest["mutation"]["files"]}
    covered = set()
    failures = []
    for entry in lifecycle:
        if not isinstance(entry, dict) or set(entry) != {"requirement", "acceptance_criterion",
                "architecture_decision", "implementation_task_and_changed_boundary",
                "independent_test_or_review_evidence", "production_signal_and_threshold",
                "rollback_containment_or_forward_recovery"}:
            raise graph.GraphError("manifest lifecycle entry has incomplete v3 fields")
        clause = entry["requirement"]
        section = re.search(r"^### " + re.escape(clause) + r" — [^\n]+\n(.*?)(?=^#{1,3} |\Z)",
                            spec, re.M | re.S)
        fields_found = re.findall(r"^\*\*(Applies to|Normative|Falsified by|Why|Enforced by):\*\*",
                                  section[1] if section else "", re.M)
        normative = re.search(r"^\*\*Normative:\*\*(.*?)(?=^\*\*[A-Z][^\n]*?:\*\*|\Z)",
                              section[1] if section else "", re.M | re.S)
        failure = re.search(r"^\*\*Falsified by:\*\*(.*?)(?=^\*\*[A-Z][^\n]*?:\*\*|\Z)",
                            section[1] if section else "", re.M | re.S)
        failure_text = failure[1].strip() if failure else None
        acceptance = entry["acceptance_criterion"]
        if (fields_found != ["Applies to", "Normative", "Falsified by", "Why", "Enforced by"]
                or normative is None or len(normative[1].strip()) < 20
                or re.search(r"\bMUST(?:\s+NOT)?\b", normative[1]) is None
                or not failure_text or not isinstance(acceptance, dict)
                or set(acceptance) != {"reference", "observable_failure"}
                or acceptance["reference"] != SPEC + "#" + clause + "/Falsified-by"
                or acceptance["observable_failure"] != failure_text):
            raise graph.GraphError("manifest acceptance is not the actual clause failure")
        failures.append({"requirement": clause, "reference": acceptance["reference"],
                         "observable_failure": failure_text})
        implementation = entry["implementation_task_and_changed_boundary"]
        if (not isinstance(implementation, dict) or set(implementation) != {"task_reference", "changed_paths"}
                or implementation["task_reference"] != "PR#" + str(item["pr"]["number"])
                or not isinstance(implementation["changed_paths"], list)
                or not implementation["changed_paths"]
                or len(implementation["changed_paths"]) != len(set(implementation["changed_paths"]))
                or not set(implementation["changed_paths"]) <= mutation_paths):
            raise graph.GraphError("manifest lifecycle is not bound to this PR mutation")
        covered.update(implementation["changed_paths"])
        evidence = entry["independent_test_or_review_evidence"]
        if evidence != {"binding": "manifest.source+proof+mutation+red+green",
                        "test_path": manifest["proof"]["test_path"],
                        "test_name": manifest["proof"]["test_name"]}:
            raise graph.GraphError("manifest lifecycle evidence binding changed")
        decision = entry["architecture_decision"]
        signal = entry["production_signal_and_threshold"]
        recovery = entry["rollback_containment_or_forward_recovery"]
        if (not isinstance(decision, dict) or set(decision) != {"status", "reference", "reason", "approver"}
                or not isinstance(signal, dict) or set(signal) != {"status", "reference", "threshold", "reason", "approver"}
                or not isinstance(recovery, dict) or set(recovery) != {"mode", "control", "reference"}
                or recovery["mode"] not in {"rollback", "containment", "forward_recovery"}
                or not substantive(recovery["control"], 30) or not reference(recovery["reference"])):
            raise graph.GraphError("manifest lifecycle decision, signal or recovery is incomplete")
        for name, link in (("architecture_decision", decision), ("production_signal_and_threshold", signal)):
            if link["status"] == "applicable":
                if (not reference(link["reference"], "docs/architecture/" if name == "architecture_decision" else "docs/")
                        or link["reason"] is not None or link["approver"] is not None
                        or name == "production_signal_and_threshold" and (
                            not substantive(link["threshold"], 12)
                            or not re.search(r"(?:[<>]=?|=|≤|≥)\s*\d|\b(?:zero|none)\b", link["threshold"], re.I))
                        or name == "architecture_decision" and "threshold" in link):
                    raise graph.GraphError("manifest applicable lifecycle link is invalid")
            elif link["status"] == "N/A":
                approver = link["approver"]
                if (link["reference"] is not None or not substantive(link["reason"], 30)
                        or name == "production_signal_and_threshold" and link["threshold"] is not None
                        or not isinstance(approver, dict) or set(approver) != {"login", "id", "approval_reference"}
                        or (approver["login"], approver["id"]) != ("MILTONADINA", 106546372)):
                    raise graph.GraphError("manifest N/A lifecycle link is invalid")
                prefix = "https://github.com/" + REPOSITORY + "/pull/" + str(item["pr"]["number"]) + "#issuecomment-"
                url = approver["approval_reference"]
                if not isinstance(url, str) or not url.startswith(prefix) or not url[len(prefix):].isdigit():
                    raise graph.GraphError("manifest N/A approval URL is not this PR")
                comment_id = int(url[len(prefix):])
                comment = github.api("GET", "repos/" + REPOSITORY + "/issues/comments/" + str(comment_id))
                blob = workspace.after_identity(manifest_bytes, None, "sha1")["git_blob"]
                expected = ("BRIGHTPATH-LIFECYCLE-N-A/v1 manifest_blob=" + blob + " pr="
                            + str(item["pr"]["number"]) + " clause=" + clause + " link=" + name)
                if (comment.get("id") != comment_id or comment.get("html_url") != url
                        or comment.get("issue_url") != "https://api.github.com/repos/" + REPOSITORY
                        + "/issues/" + str(item["pr"]["number"])
                        or comment.get("body") != expected or comment.get("user", {}).get("id") != 106546372
                        or comment.get("user", {}).get("login") != "MILTONADINA"
                        or comment.get("author_association") not in {"OWNER", "MEMBER", "COLLABORATOR"}
                        or not isinstance(comment.get("created_at"), str)
                        or comment.get("created_at") != comment.get("updated_at")):
                    raise graph.GraphError("manifest N/A approval is not an authenticated exact comment")
            else:
                raise graph.GraphError("manifest lifecycle link status is invalid")
    if covered != mutation_paths or manifest["proof"]["expected_failure_sha256"] != hashlib.sha256(
            encoded(sorted(failures, key=lambda value: value["requirement"]))).hexdigest():
        raise graph.GraphError("manifest lifecycle path coverage or expected failure digest changed")
    return manifest


def validate_plan(plan, evidence, proof_path, green_paths, red_tree, green_tree, git):
    if not isinstance(plan, dict) or set(plan) != {"clauses", "proof", "source", "mutation"}:
        raise graph.GraphError("planned v3 evidence fields are incomplete")
    clauses = plan["clauses"]
    if (not isinstance(clauses, list) or not 1 <= len(clauses) <= 20
            or len(clauses) != len(set(clauses))
            or any(not isinstance(c, str) or not re.fullmatch(r"INV-[A-Z]+-\d{3}", c) for c in clauses)):
        raise graph.GraphError("planned clause set is invalid")
    proof, source, mutation = plan["proof"], plan["source"], plan["mutation"]
    if (not isinstance(proof, dict) or set(proof) != {"test_path", "test_name", "test_blob_sha", "expected_failure_sha256"}
            or proof["test_path"] != proof_path or not execution_input_path(proof_path)
            or not isinstance(proof["test_name"], str) or len(proof["test_name"].strip()) < 8
            or not re.fullmatch(r"[0-9a-f]{64}", proof["expected_failure_sha256"])):
        raise graph.GraphError("planned immutable proof test is invalid")
    changes = {item["path"]: item for item in evidence["changes"]}
    if changes[proof_path]["after"] is None or proof["test_blob_sha"] != changes[proof_path]["after"]["git_blob"]:
        raise graph.GraphError("planned proof blob differs from reviewed after-bytes")
    if (not isinstance(source, dict) or set(source) != {"repository", "repository_id", "workflow_id",
            "workflow_path", "workflow_blob_sha", "job_id", "job_name", "step_name",
            "command_sha256", "input_closure_sha256", "input_count"}
            or source["repository"] != REPOSITORY or source["repository_id"] != REPOSITORY_ID
            or type(source["workflow_id"]) is not int or source["workflow_id"] <= 0
            or source["workflow_path"] != WORKFLOW or source["job_id"] != "local-gates-mirror"
            or source["job_name"] != JOB_NAME or source["step_name"] != STEP_NAME
            or source["command_sha256"] != hashlib.sha256(SOURCE_COMMAND.encode()).hexdigest()):
        raise graph.GraphError("planned canonical hosted command is invalid")
    red_entries, green_entries = git.tree_entries(red_tree), git.tree_entries(green_tree)
    if (WORKFLOW not in red_entries or red_entries[WORKFLOW] != green_entries.get(WORKFLOW)
            or red_entries[WORKFLOW]["sha"] != source["workflow_blob_sha"]):
        raise graph.GraphError("canonical workflow blob changed across RED/GREEN")
    unchanged = [red_entries[path] for path in sorted(set(red_entries) | set(green_entries))
                 if red_entries.get(path) == green_entries.get(path)]
    closure = hashlib.sha256("".join(f"{e['path']}\0{e['mode']}\0{e['type']}\0{e['sha']}\n"
                                  for e in unchanged).encode()).hexdigest()
    if not unchanged or source["input_count"] != len(unchanged) or source["input_closure_sha256"] != closure:
        raise graph.GraphError("planned complete unchanged-tree closure changed")
    if (not isinstance(mutation, dict) or set(mutation) != {"red_tree_sha", "green_tree_sha", "files", "digest"}
            or mutation["red_tree_sha"] != red_tree or mutation["green_tree_sha"] != green_tree
            or not isinstance(mutation["files"], list)):
        raise graph.GraphError("planned RED/GREEN mutation trees changed")
    files = []
    for path in sorted(green_paths):
        if execution_input_path(path):
            raise graph.GraphError("v3 GREEN implementation changes immutable execution input")
        before, after = changes[path]["before"], changes[path]["after"]
        red = red_entries.get(path)
        green = green_entries.get(path)
        if ((red["sha"] if red else None) != (before["git_blob"] if before else None)
                or (green["sha"] if green else None) != (after["git_blob"] if after else None)):
            raise graph.GraphError("planned mutation blob differs from reviewed scope")
        files.append({"path": path, "status": "added" if before is None else "removed" if after is None else "modified",
                      "before_git_sha": before["git_blob"] if before else None,
                      "before_sha256": before["sha256"] if before else None,
                      "after_git_sha": after["git_blob"] if after else None,
                      "after_sha256": after["sha256"] if after else None})
    if mutation["files"] != files or mutation["digest"] != hashlib.sha256(encoded(files)).hexdigest():
        raise graph.GraphError("planned mutation differs from reviewed exact bytes")
    return plan


class Publisher:
    def __init__(self, directory, *, root=graph.ROOT, git=None, github=None):
        self.directory = runtime.safe_directory(directory)
        self.root = Path(root).resolve()
        self.git = git or Git(self.root)
        self.github = github or GitHub()

    def _record(self):
        item = read(self.directory)
        if item is None:
            raise graph.GraphError("no reserved publication")
        return item

    def _current_controls(self, item):
        if item["effect"] is None:
            raise graph.GraphError("reviewed effect is not bound")
        expected_graph = (item["attestation"]["graph_after"] if item["attestation"] is not None
                          else item["effect"]["evidence"]["graph_sha256"])
        if graph.digest(graph.build()) != expected_graph:
            raise graph.GraphError("publication task control or source bytes changed")
        with runtime.connect(self.directory) as db:
            if repairs.recovery_epoch(db) != item["generation"]:
                raise graph.GraphError("publication recovery generation changed")
            active = handoffs.current_record(db)
            if (active is None or (active["id"], active["owner"], active["seq"], active["head_sha"], active["node"]) != (
                    item["handoff"], item["owner"], item["seq"], item["handoff_head"], item["task"])):
                raise graph.GraphError("publication handoff owner/head changed")
        expected_binding = (item["attestation"]["source_after"] if item["attestation"] is not None
                            else item["effect"]["evidence"]["source_binding"])
        if runtime.binding(graph.build()) != expected_binding:
            raise graph.GraphError("publication source binding changed")
        if item["attestation"] is not None:
            path = self.root / MANIFEST
            if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != item["attestation"]["after_sha256"]:
                raise graph.GraphError("attestation bytes changed after transition")
            if item["phase"] in {"ATTESTATION", "COMPLETE"}:
                review = manifest_scope(self.directory, self.root, item, item["attestation"]["review"]["scope"],
                                        path.read_bytes(), applied=True)
                if review != item["attestation"]["review"]:
                    raise graph.GraphError("closed manifest review changed after attestation commit")
        images = workspace.snapshot(self.root)["files"]
        if any(images.get(change["path"]) != change["after"]
               for change in item["effect"]["evidence"]["changes"]):
            raise graph.GraphError("reviewed effect bytes changed during publication")

    def reserve(self, task, owner, handoff, seq, title, *, kind="chore"):
        with runtime.lease(self.directory):
            if read(self.directory) is not None:
                raise graph.GraphError("publication already reserved; reconcile or finish it")
            handoff_record = _owned_handoff(self.directory, task, owner, handoff, seq)
            value = graph.build()
            node = graph.validate(value)[0].get(task, {})
            if node.get("kind") != "task" or not node.get("payload", {}).get("write_paths"):
                raise graph.GraphError("publication target is not a selected writable task")
            if kind not in {"feature", "fix", "chore", "release"}:
                raise graph.GraphError("invalid short-lived branch class")
            handoffs.text(title, "draft PR title", 200)
            if not self.git.clean_index() or self.git.dirty():
                raise graph.GraphError("branch reservation requires a clean index/worktree")
            if self.git.origin() not in {"git@github.com:" + REPOSITORY + ".git",
                                         "https://github.com/" + REPOSITORY + ".git",
                                         "https://github.com/" + REPOSITORY}:
                raise graph.GraphError("origin is not the canonical repository")
            self.github.repository()
            actor = self.github.actor()
            base = self.github.branch("dev")
            if base is None or base.get("protected") is not True:
                raise graph.GraphError("current protected remote dev is unavailable")
            sha = base["commit"]["sha"]
            if self.git.fetch_dev() != sha or self.github.branch("dev")["commit"]["sha"] != sha:
                raise graph.GraphError("remote dev moved during branch reservation")
            if self.git.branch() != "dev" or self.git.head() != sha:
                raise graph.GraphError("local baseline is not the exact current dev branch and head")
            identifier = str(uuid.uuid4())
            branch = kind + "/" + re.sub(r"[^a-z0-9]+", "-", task.lower()).strip("-") + "-" + identifier[:12]
            if not BRANCH.fullmatch(branch) or self.github.branch(branch) or self.github.pulls(branch):
                raise graph.GraphError("branch or PR is already owned")
            record = {"id": identifier, "task": task, "handoff": handoff, "owner": owner,
                      "seq": seq, "handoff_head": handoff_record["head_sha"],
                      "branch": branch, "base": sha, "base_tree": self.git.tree(),
                      "graph_sha256": graph.digest(value), "source_binding": runtime.binding(value),
                      "title": title, "actor": actor, "phase": "RESERVING", "effect": None, "commits": {},
                      "remote": {}, "hosted": {}, "pr": None, "pending": None, "attestation": None,
                      "generation": None}
            write(self.directory, record)
            self.git.switch_new(branch, sha)
            record["phase"] = "BRANCH"
            write(self.directory, record)
            return record

    def bind_effect(self, scope_id, proof_path, contract_plan):
        with runtime.lease(self.directory):
            item = self._record()
            if item["phase"] != "BRANCH" or item["pending"] is not None:
                raise graph.GraphError("effect can bind only before RED publication")
            if self.git.branch() != item["branch"] or self.git.head() != item["base"]:
                raise graph.GraphError("branch moved before effect binding")
            evidence = effect_evidence(self.directory, item["task"], scope_id, item)
            if evidence["graph_sha256"] != item["graph_sha256"]:
                raise graph.GraphError("task control changed since branch reservation")
            paths = {change["path"] for change in evidence["changes"]}
            declared = set(graph.validate(graph.build())[0][item["task"]]["payload"]["write_paths"])
            if (proof_path not in paths or proof_path not in declared or MANIFEST in paths
                    or not paths <= declared or not policy.engineering_path(proof_path)
                    and not proof_path.startswith(("apps/", "backend/", "packages/", "supabase/"))):
                raise graph.GraphError("proof/effect escaped declared exact task paths")
            setup = sorted(paths & {proof_path, SPEC})
            green = sorted(paths - set(setup))
            if not green or sorted(self.git.dirty()) != sorted(paths) or not self.git.clean_index():
                raise graph.GraphError("effect must have exact setup and GREEN worktree delta")
            snap = workspace.snapshot(self.root)
            for change in evidence["changes"]:
                if snap["files"].get(change["path"]) != change["after"]:
                    raise graph.GraphError("effect byte image changed after review")
            red_tree = self.git.preview_tree(self.directory, item["base"], setup)
            green_tree = self.git.preview_tree(self.directory, red_tree, green)
            validate_plan(contract_plan, evidence, proof_path, green, red_tree, green_tree, self.git)
            item["effect"] = {"evidence": evidence, "proof_path": proof_path,
                              "setup_paths": setup, "green_paths": green,
                              "working_sha256": graph.digest({p: snap["files"][p] for p in paths}),
                              "contract_plan": contract_plan}
            item["generation"] = evidence["generation"]
            item["phase"] = "EFFECT"
            write(self.directory, item)
            return item["effect"]

    def _commit(self, phase, paths, message, prior, next_phase):
        with runtime.lease(self.directory):
            return self._commit_locked(phase, paths, message, prior, next_phase)

    def _commit_locked(self, phase, paths, message, prior, next_phase):
            item = self._record()
            if item["phase"] != prior or item["pending"] is not None:
                raise graph.GraphError("commit phase or reconciliation state changed")
            self._current_controls(item)
            if phase == "green" and ("red" not in item["hosted"] or item["pr"] is None):
                raise graph.GraphError("hosted RED and draft PR required before GREEN")
            if phase == "attestation" and "green" not in item["hosted"]:
                raise graph.GraphError("hosted GREEN required before attestation")
            if self.git.branch() != item["branch"] or not self.git.clean_index():
                raise graph.GraphError("publication branch/index changed")
            expected_parent = item["base"] if phase == "red" else item["commits"]["red"]["head"] if phase == "green" else item["commits"]["green"]["head"]
            if self.git.head() != expected_parent:
                raise graph.GraphError("Git lineage changed before commit")
            expected_graph = (item["attestation"]["graph_after"] if phase == "attestation"
                              else item["effect"]["evidence"]["graph_sha256"])
            if graph.digest(graph.build()) != expected_graph:
                raise graph.GraphError("unreviewed graph or task control byte changed")
            with runtime.connect(self.directory) as db:
                if repairs.recovery_epoch(db) != item["generation"]:
                    raise graph.GraphError("recovery generation changed during publication")
            expected_dirty = (set(item["effect"]["setup_paths"] + item["effect"]["green_paths"])
                              if phase == "red" else set(item["effect"]["green_paths"])
                              if phase == "green" else {MANIFEST})
            if set(self.git.dirty()) != expected_dirty or set(paths) - expected_dirty:
                raise graph.GraphError("dirty or out-of-scope worktree before commit")
            snap = workspace.snapshot(self.root)
            after = {change["path"]: change["after"] for change in item["effect"]["evidence"]["changes"]}
            if any(snap["files"].get(path) != image for path, image in after.items()):
                raise graph.GraphError("reviewed effect bytes changed before Git commit")
            intent = self.git.prepare_commit(self.directory, paths, message)
            if phase in {"red", "green"} and intent["tree"] != item["effect"]["contract_plan"]["mutation"][phase + "_tree_sha"]:
                raise graph.GraphError("prepared Git tree differs from pre-RED v3 plan")
            item["pending"] = {"kind": "LOCAL_COMMIT", "phase": phase, **intent}
            write(self.directory, item)
            self.git.install_commit(item["branch"], intent)
            if self.git.head() != intent["head"] or self.git.tree() != intent["tree"]:
                raise graph.GraphError("local commit transition is uncertain")
            item["commits"][phase] = intent
            item["pending"] = None
            item["phase"] = next_phase
            write(self.directory, item)
            return intent

    def commit_red(self):
        item = self._record()
        return self._commit("red", item["effect"]["setup_paths"],
                            "test/spec: establish hosted RED for " + item["task"], "EFFECT", "RED")

    def commit_green(self):
        item = self._record()
        if "red" not in item["hosted"] or item["pr"] is None:
            raise graph.GraphError("hosted RED and draft PR required before GREEN")
        return self._commit("green", item["effect"]["green_paths"],
                            "implement: " + item["task"], "RED_HOSTED", "GREEN")

    def commit_attestation(self, manifest_bytes, scope_id):
        with runtime.lease(self.directory):
            return self._commit_attestation_locked(manifest_bytes, scope_id)

    def _commit_attestation_locked(self, manifest_bytes, scope_id):
        item = self._record()
        if item["phase"] != "GREEN_HOSTED" or item["pending"] is not None:
            raise graph.GraphError("hosted GREEN required before attestation")
        if not isinstance(manifest_bytes, bytes) or len(manifest_bytes) > 2 * 1024 * 1024:
            raise graph.GraphError("manifest bytes invalid or unbounded")
        validate_manifest(manifest_bytes, item, self.root, self.github, self.git)
        self._current_controls(item)
        path = self.root / MANIFEST
        workspace.canonical_path(self.root, MANIFEST)
        if path.parent.is_symlink() or path.parent.resolve() != self.root / ".github":
            raise graph.GraphError("unsafe attestation directory")
        after_sha = hashlib.sha256(manifest_bytes).hexdigest()
        if item["attestation"] is None:
            review = manifest_scope(self.directory, self.root, item, scope_id, manifest_bytes, applied=False)
            if self.git.branch() != item["branch"] or self.git.head() != item["commits"]["green"]["head"]:
                raise graph.GraphError("GREEN lineage changed before attestation")
            if not self.git.clean_index() or self.git.dirty():
                raise graph.GraphError("attestation requires a clean exact GREEN worktree")
            before = workspace.identity(path)
            green_entry = self.git.tree_entries(item["commits"]["green"]["tree"]).get(MANIFEST)
            if (before["git_blob"] if before else None) != (green_entry["sha"] if green_entry else None):
                raise graph.GraphError("existing manifest differs from reviewed GREEN tree")
            if before is not None:
                old = graph.strict_json(path.read_bytes())
                if not isinstance(old, dict) or old.get("schema") != "brightpath-conformance/v3":
                    raise graph.GraphError("existing manifest is not a reviewed v3 predecessor")
            after = workspace.after_identity(manifest_bytes, before, "sha1")
            if before == after:
                raise graph.GraphError("attestation transition is a no-op")
            item["pending"] = {"kind": "ATTESTATION_WRITE", "before": before,
                               "after_sha256": after_sha, "after_git_blob": after["git_blob"],
                               "source_before": runtime.binding(graph.build()), "review": review}
            write(self.directory, item)
            descriptor, temp = tempfile.mkstemp(prefix=".brightpath-pr-contract-", dir=path.parent)
            try:
                with os.fdopen(descriptor, "wb") as stream:
                    os.fchmod(stream.fileno(), 0o644)
                    stream.write(manifest_bytes)
                    stream.flush()
                    os.fsync(stream.fileno())
                if workspace.identity(path) != before:
                    raise graph.GraphError("attestation predecessor changed before atomic replacement")
                os.replace(temp, path)
                folder = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
                try:
                    os.fsync(folder)
                finally:
                    os.close(folder)
            finally:
                if os.path.exists(temp):
                    os.unlink(temp)
            source_after = runtime.binding(graph.build())
            if workspace.identity(path) != after:
                raise graph.GraphError("attestation bytes changed during transition")
            item["attestation"] = {"before": before, "after_sha256": after_sha,
                                   "after_git_blob": after["git_blob"],
                                   "source_before": item["pending"]["source_before"],
                                   "source_after": source_after,
                                   "graph_after": graph.digest(graph.build()), "review": review}
            item["pending"] = None
            write(self.directory, item)
            return {"state": "ATTESTATION_SCOPE_CLOSE_REQUIRED", "scope": scope_id,
                    "sha256": after_sha}
        if (item["attestation"]["after_sha256"] != after_sha
                or item["attestation"]["review"]["scope"] != scope_id):
            raise graph.GraphError("repeated attestation bytes or scope differ from retained transition")
        review = manifest_scope(self.directory, self.root, item, scope_id, manifest_bytes, applied=True)
        if (review["request_sha256"] != item["attestation"]["review"]["request_sha256"]
                or review["review_sha256"] != item["attestation"]["review"]["review_sha256"]):
            raise graph.GraphError("manifest review changed before attestation commit")
        item["attestation"]["review"] = review
        write(self.directory, item)
        return self._commit_locked("attestation", [MANIFEST], "attest: " + item["task"],
                                   "GREEN_HOSTED", "ATTESTATION")

    def _owned_pr(self, item, candidate):
        if (not isinstance(candidate, dict) or candidate.get("base", {}).get("ref") != "dev"
                or candidate.get("head", {}).get("ref") != item["branch"]
                or candidate.get("head", {}).get("repo", {}).get("id") != REPOSITORY_ID
                or candidate.get("base", {}).get("repo", {}).get("id") != REPOSITORY_ID
                or candidate.get("draft") is not True or candidate.get("state") != "open"
                or candidate.get("user", {}).get("id") != item["actor"]["id"]
                or candidate.get("user", {}).get("login") != item["actor"]["login"]
                or "BRIGHTPATH-GRAPH-PUBLICATION:" + item["id"] not in candidate.get("body", "")
                or not isinstance(candidate.get("number"), int)
                or candidate.get("html_url") != "https://github.com/" + REPOSITORY + "/pull/" + str(candidate["number"])):
            raise graph.GraphError("PR is not the exact owned draft")
        return {"number": candidate["number"], "url": candidate["html_url"],
                "head": candidate["head"]["sha"], "base": candidate["base"]["sha"]}

    def _remote_intent(self, operation, phase, target, *, leased=False):
        with nullcontext() if leased else runtime.lease(self.directory):
            item = self._record()
            if item["pending"] is not None:
                raise graph.GraphError("uncertain publication write requires reconciliation")
            if item["phase"] != phase:
                raise graph.GraphError("remote publication phase changed")
            self._current_controls(item)
            self.github.repository()
            dev = self.github.branch("dev")
            if dev is None or dev.get("protected") is not True or dev["commit"]["sha"] != item["base"]:
                raise graph.GraphError("remote dev moved; exact PR base is stale")
            branch = self.github.branch(item["branch"])
            pulls = self.github.pulls(item["branch"])
            if operation == "PUSH":
                expected = item["remote"].get("head")
                actual = branch["commit"]["sha"] if branch else None
                if actual != expected:
                    raise graph.GraphError("remote branch/PR ownership changed before push")
                if item["pr"] is None:
                    if phase != "RED" or pulls:
                        raise graph.GraphError("RED push has a foreign or unexpected PR")
                elif (phase not in {"GREEN", "ATTESTATION"} or len(pulls) != 1
                      or self._owned_pr(item, pulls[0]) != item["pr"]):
                    raise graph.GraphError("owned draft PR changed before push")
                if self.git.branch() != item["branch"] or self.git.head() != target:
                    raise graph.GraphError("local branch is not the exact push target")
                self.git.ancestor(item["base"], target)
                if expected is not None:
                    self.git.ancestor(expected, target)
            elif operation == "PR":
                if branch is None or branch["commit"]["sha"] != target or pulls:
                    raise graph.GraphError("draft PR already exists or remote head changed")
            else:
                raise graph.GraphError("unknown remote mutation")
            item["pending"] = {"kind": operation, "target": target, "previous": item["remote"].get("head"),
                               "previous_pr": item["pr"] if operation == "PUSH" else None}
            write(self.directory, item)
            return item

    def push(self, phase):
        with runtime.lease(self.directory):
            return self._push_locked(phase)

    def _push_locked(self, phase):
        if phase not in {"red", "green", "attestation"}:
            raise graph.GraphError("invalid publication push phase")
        item = self._record()
        if item["phase"] != phase.upper() or phase not in item["commits"]:
            raise graph.GraphError("commit is not ready for push")
        target = item["commits"][phase]["head"]
        if item["pending"] is not None:
            raise graph.GraphError("uncertain publication write requires reconciliation")
        if item["remote"].get("head") == target:
            self._current_controls(item)
            self.github.repository()
            branch = self.github.branch(item["branch"])
            dev = self.github.branch("dev")
            if (branch is None or branch["commit"]["sha"] != target or dev is None
                    or dev.get("protected") is not True or dev["commit"]["sha"] != item["base"]):
                raise graph.GraphError("previously pushed branch is no longer current")
            pulls = self.github.pulls(item["branch"])
            if item["pr"] is None:
                if phase != "red" or pulls:
                    raise graph.GraphError("reused RED push has a foreign PR")
            elif len(pulls) != 1 or self._owned_pr(item, pulls[0]) != item["pr"]:
                raise graph.GraphError("reused push draft PR changed")
            return {"state": "PUSH_REUSED", "head": target}
        item = self._remote_intent("PUSH", phase.upper(), target, leased=True)
        try:
            self._current_controls(item)
            pulls = self.github.pulls(item["branch"])
            if item["pr"] is None:
                if pulls:
                    raise graph.GraphError("foreign PR appeared before RED push")
            elif len(pulls) != 1 or self._owned_pr(item, pulls[0]) != item["pr"]:
                raise graph.GraphError("owned draft PR changed before remote push")
            if item["pr"] is not None:
                item["pr"] = {**item["pr"], "head": target}
                write(self.directory, item)
            self.git.push(item["branch"], item["pending"]["target"], item["pending"]["previous"])
        except Exception:
            return {"state": "REMOTE_RECONCILIATION_REQUIRED", "operation": "PUSH"}
        return self.reconcile(leased=True)

    def create_draft(self):
        with runtime.lease(self.directory):
            return self._create_draft_locked()

    def _create_draft_locked(self):
        item = self._record()
        if item["phase"] != "RED" or item["remote"].get("head") != item["commits"]["red"]["head"]:
            raise graph.GraphError("pushed RED head required before draft PR")
        if item["pending"] is not None:
            raise graph.GraphError("uncertain publication write requires reconciliation")
        if item["pr"] is not None:
            self._current_controls(item)
            pulls = self.github.pulls(item["branch"])
            if len(pulls) != 1 or self._owned_pr(item, pulls[0]) != item["pr"]:
                raise graph.GraphError("owned draft PR changed before idempotent observation")
            return {"state": "DRAFT_PR_REUSED", "pr": item["pr"]}
        item = self._remote_intent("PR", "RED", item["commits"]["red"]["head"], leased=True)
        marker = "BRIGHTPATH-GRAPH-PUBLICATION:" + item["id"]
        try:
            self._current_controls(item)
            self.github.create_pr(item["branch"], item["title"], marker)
        except Exception:
            return {"state": "REMOTE_RECONCILIATION_REQUIRED", "operation": "PR"}
        return self.reconcile(leased=True)

    def reconcile(self, *, leased=False):
        """One authenticated read settles a pending write or exposes a retry fence."""
        with nullcontext() if leased else runtime.lease(self.directory):
            item = self._record()
            pending = item["pending"]
            if item["phase"] == "RESERVING" and pending is None:
                handoff = _owned_handoff(self.directory, item["task"], item["owner"],
                                         item["handoff"], item["seq"])
                value = graph.build()
                if (handoff["head_sha"] != item["handoff_head"]
                        or graph.digest(value) != item["graph_sha256"]
                        or runtime.binding(value) != item["source_binding"]):
                    raise graph.GraphError("reserved handoff, graph or source binding changed")
                self.github.repository()
                dev = self.github.branch("dev")
                if dev is None or dev.get("protected") is not True or dev["commit"]["sha"] != item["base"]:
                    raise graph.GraphError("remote dev moved before branch reservation reconciliation")
                if (self.git.fetch_dev() != item["base"] or self.git.head() != item["base"]
                        or self.git.tree() != item["base_tree"] or not self.git.clean_index()
                        or self.git.dirty() or self.git.origin() not in {
                            "git@github.com:" + REPOSITORY + ".git",
                            "https://github.com/" + REPOSITORY + ".git",
                            "https://github.com/" + REPOSITORY}):
                    raise graph.GraphError("reserved Git base, index or source changed")
                ref = self.git.local_ref(item["branch"])
                if ref is not None and ref != item["base"]:
                    raise graph.GraphError("reserved branch was taken by another commit")
                if ref is None:
                    if self.git.branch() != "dev":
                        raise graph.GraphError("branch reservation source branch changed")
                    self.git.switch_new(item["branch"], item["base"])
                if self.git.branch() != item["branch"] or self.git.head() != item["base"]:
                    raise graph.GraphError("reserved branch cannot be reconciled")
                item["phase"] = "BRANCH"
                write(self.directory, item)
                return {"state": "BRANCH_RECONCILED", "branch": item["branch"]}
            if pending is None:
                raise graph.GraphError("no uncertain publication intent")
            if pending["kind"] == "ATTESTATION_WRITE":
                path = self.root / MANIFEST
                current = workspace.identity(path)
                if current == pending["before"]:
                    self._current_controls(item)
                    if runtime.binding(graph.build()) != pending["source_before"]:
                        raise graph.GraphError("no-effect attestation source changed")
                    item["pending"] = None
                    write(self.directory, item)
                    return {"state": "RETRY_READY", "operation": "ATTESTATION_WRITE"}
                if (current is None or current.get("sha256") != pending["after_sha256"]
                        or current.get("git_blob") != pending["after_git_blob"]):
                    raise graph.GraphError("attestation write has divergent on-disk bytes")
                with runtime.connect(self.directory) as db:
                    if repairs.recovery_epoch(db) != item["generation"]:
                        raise graph.GraphError("publication recovery generation changed")
                if (self.git.branch() != item["branch"]
                        or self.git.head() != item["commits"]["green"]["head"]
                        or not self.git.clean_index()):
                    raise graph.GraphError("uncertain attestation Git lineage or index changed")
                manifest_bytes = path.read_bytes()
                if pending["source_before"] != item["effect"]["evidence"]["source_binding"]:
                    raise graph.GraphError("uncertain manifest source predecessor changed")
                reviewed = manifest_scope(self.directory, self.root, item,
                                          pending["review"]["scope"], manifest_bytes, applied=None)
                if reviewed != pending["review"] or workspace.identity(path) != current:
                    raise graph.GraphError("uncertain manifest write lacks exact reviewed application")
                if graph.digest(graph.build()) != item["effect"]["evidence"]["graph_sha256"]:
                    raise graph.GraphError("uncertain manifest graph control changed")
                source_after = runtime.binding(graph.build())
                item["attestation"] = {"before": pending["before"],
                                       "after_sha256": pending["after_sha256"],
                                       "after_git_blob": pending["after_git_blob"],
                                       "source_before": pending["source_before"],
                                       "source_after": source_after,
                                       "graph_after": graph.digest(graph.build()),
                                       "review": pending["review"]}
                item["pending"] = None
                write(self.directory, item)
                return {"state": "ATTESTATION_SCOPE_CLOSE_REQUIRED",
                        "scope": pending["review"]["scope"], "sha256": current["sha256"]}
            if pending["kind"] == "LOCAL_COMMIT":
                actual = self.git.head()
                if self.git.branch() != item["branch"]:
                    raise graph.GraphError("local commit branch changed during reconciliation")
                self._current_controls(item)
                if pending["phase"] == "attestation":
                    review = manifest_scope(self.directory, self.root, item, item["attestation"]["review"]["scope"],
                                            (self.root / MANIFEST).read_bytes(), applied=True)
                    if review != item["attestation"]["review"]:
                        raise graph.GraphError("manifest review changed during local commit reconciliation")
                if actual == pending["head"] and self.git.tree() == pending["tree"]:
                    index_tree = self.git.index_tree()
                    parent_tree = self.git.tree(pending["parent"])
                    if index_tree == parent_tree:
                        self.git.run("reset", "--mixed", actual)
                    elif index_tree != pending["tree"] or not self.git.clean_index():
                        raise graph.GraphError("staged index changed after uncertain local commit")
                    item["commits"][pending["phase"]] = {k: pending[k] for k in ("parent", "tree", "head", "paths")}
                    item["phase"] = {"red": "RED", "green": "GREEN", "attestation": "ATTESTATION"}[pending["phase"]]
                    item["pending"] = None
                    write(self.directory, item)
                    return {"state": "LOCAL_COMMIT_RECONCILED", "head": actual}
                if actual == pending["parent"] and self.git.clean_index():
                    item["pending"] = None
                    write(self.directory, item)
                    return {"state": "RETRY_READY", "operation": "LOCAL_COMMIT"}
                raise graph.GraphError("local commit is not installed; explicit recovery required")
            # A remote acknowledgement cannot outlive its selected handoff,
            # exact effect binding, or recovery generation.
            self._current_controls(item)
            self.github.repository()
            dev = self.github.branch("dev")
            branch = self.github.branch(item["branch"])
            pulls = self.github.pulls(item["branch"])
            if dev is None or dev.get("protected") is not True or dev["commit"]["sha"] != item["base"]:
                raise graph.GraphError("remote dev moved during publication reconciliation")
            current = branch["commit"]["sha"] if branch else None
            if pending["kind"] == "PUSH":
                if current == pending["target"]:
                    if item["pr"] is None:
                        if item["phase"] != "RED" or pulls:
                            raise graph.GraphError("reconciled RED push has a foreign PR")
                    elif len(pulls) != 1 or self._owned_pr(item, pulls[0]) != item["pr"]:
                        raise graph.GraphError("reconciled push draft PR changed")
                    item["remote"]["head"] = current
                    item["pending"] = None
                    write(self.directory, item)
                    return {"state": "PUSH_RECONCILED", "head": current}
                prior_pr = pending["previous_pr"]
                owned_existing = (prior_pr is None and not pulls) or (
                    prior_pr is not None and len(pulls) == 1
                    and self._owned_pr(item, pulls[0]) == prior_pr)
                if current == pending["previous"] and owned_existing:
                    item["pr"] = prior_pr
                    item["pending"] = None
                    write(self.directory, item)
                    return {"state": "RETRY_READY", "operation": "PUSH"}
                raise graph.GraphError("remote branch diverged or PR ownership changed")
            if pending["kind"] == "PR":
                if current != pending["target"] or len(pulls) > 1:
                    raise graph.GraphError("draft PR remote branch or inventory changed")
                if not pulls:
                    item["pending"] = None
                    write(self.directory, item)
                    return {"state": "RETRY_READY", "operation": "PR"}
                item["pr"] = self._owned_pr(item, pulls[0])
                item["pending"] = None
                write(self.directory, item)
                return {"state": "DRAFT_PR_RECONCILED", "pr": item["pr"]}
            raise graph.GraphError("unknown pending remote write")

    def observe_hosted(self, phase, run_id):
        if phase not in {"red", "green"}:
            raise graph.GraphError("hosted phase must be RED or GREEN")
        with runtime.lease(self.directory):
            item = self._record()
            if item["pending"] is not None or item["pr"] is None or item["phase"] != phase.upper():
                raise graph.GraphError("hosted observation requires settled branch and draft PR")
            self._current_controls(item)
            sha = item["commits"][phase]["head"]
            if item["remote"].get("head") != sha:
                raise graph.GraphError("hosted check head was not pushed")
            self.github.repository()
            dev = self.github.branch("dev")
            branch = self.github.branch(item["branch"])
            pulls = self.github.pulls(item["branch"])
            if (dev is None or dev.get("protected") is not True or dev["commit"]["sha"] != item["base"] or branch is None
                    or branch["commit"]["sha"] != sha or len(pulls) != 1
                    or self._owned_pr(item, pulls[0])["number"] != item["pr"]["number"]):
                raise graph.GraphError("hosted PR/base/head changed")
            plan = item["effect"]["contract_plan"]
            evidence = self.github.hosted(run_id, sha, item["base"], item["pr"]["number"],
                                          item["branch"], "failure" if phase == "red" else "success",
                                          plan["source"]["workflow_id"], fingerprint(phase, plan),
                                          fingerprint("green" if phase == "red" else "red", plan))
            final_dev = self.github.branch("dev")
            final_branch = self.github.branch(item["branch"])
            if (final_dev is None or final_dev.get("protected") is not True
                    or final_dev["commit"]["sha"] != item["base"]
                    or final_branch is None or final_branch["commit"]["sha"] != sha):
                raise graph.GraphError("hosted source changed during terminal re-observation")
            item["hosted"][phase] = evidence
            item["phase"] = "RED_HOSTED" if phase == "red" else "GREEN_HOSTED"
            write(self.directory, item)
            return evidence

    def finish(self):
        with runtime.lease(self.directory):
            item = self._record()
            if (item["phase"] != "ATTESTATION" or item["pending"] is not None
                    or item["remote"].get("head") != item["commits"]["attestation"]["head"]):
                raise graph.GraphError("pushed attestation and hosted final checks required")
            self._current_controls(item)
            self.github.repository()
            dev = self.github.branch("dev")
            branch = self.github.branch(item["branch"])
            pulls = self.github.pulls(item["branch"])
            if (dev is None or dev.get("protected") is not True or dev["commit"]["sha"] != item["base"] or branch is None
                    or branch["commit"]["sha"] != item["commits"]["attestation"]["head"]
                    or len(pulls) != 1 or self._owned_pr(item, pulls[0])["number"] != item["pr"]["number"]):
                raise graph.GraphError("final remote identity changed")
            checks = self.github.final_checks(item["commits"]["attestation"]["head"],
                                              item["base"], item["branch"], item["pr"]["number"])
            status = self.github.attestation_status(item["commits"]["attestation"]["head"], pulls[0])
            final_dev = self.github.branch("dev")
            final_branch = self.github.branch(item["branch"])
            final_pulls = self.github.pulls(item["branch"])
            if (final_dev is None or final_dev.get("protected") is not True
                    or final_dev["commit"]["sha"] != item["base"]
                    or final_branch is None or final_branch["commit"]["sha"] != item["commits"]["attestation"]["head"]
                    or len(final_pulls) != 1 or final_pulls[0].get("updated_at") != pulls[0].get("updated_at")
                    or self._owned_pr(item, final_pulls[0])["number"] != item["pr"]["number"]):
                raise graph.GraphError("final remote source changed during check observation")
            item["hosted"]["final"] = checks
            item["hosted"]["attestation_status"] = status
            item["phase"] = "COMPLETE"
            write(self.directory, item)
            return {"state": "DRAFT_PR_WITH_HOSTED_EVIDENCE", "url": item["pr"]["url"],
                    "head_sha": item["commits"]["attestation"]["head"], "checks": checks,
                    "attestation_status": status,
                    "protected_settlement": False, "release": False}


def main(argv=None):
    parser = argparse.ArgumentParser(description="BrightPath graph-owned draft PR publication")
    parser.add_argument("action", choices=("status", "reserve", "bind-effect", "commit-red", "push-red",
        "create-draft", "observe-red", "commit-green", "push-green", "observe-green",
        "commit-attestation", "push-attestation", "finish", "reconcile"))
    parser.add_argument("--evidence-dir", required=True, type=Path)
    parser.add_argument("--task")
    parser.add_argument("--owner")
    parser.add_argument("--handoff")
    parser.add_argument("--seq", type=int)
    parser.add_argument("--title")
    parser.add_argument("--kind", default="chore")
    parser.add_argument("--scope")
    parser.add_argument("--attestation-scope")
    parser.add_argument("--proof-path")
    parser.add_argument("--contract-plan", type=Path)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--run-id", type=int)
    args = parser.parse_args(argv)
    publisher = Publisher(args.evidence_dir)
    if args.action == "status":
        result = read(publisher.directory) or {"state": "NO_PUBLICATION"}
    elif args.action == "reserve":
        if any(value is None for value in (args.task, args.owner, args.handoff, args.seq, args.title)):
            parser.error("reserve requires task, owner, handoff, seq and title")
        result = publisher.reserve(args.task, args.owner, args.handoff, args.seq, args.title, kind=args.kind)
    elif args.action == "bind-effect":
        if args.scope is None or args.proof_path is None or args.contract_plan is None:
            parser.error("bind-effect requires scope, proof-path and contract-plan")
        result = publisher.bind_effect(args.scope, args.proof_path,
                                       graph.strict_json(args.contract_plan.read_bytes()))
    elif args.action == "commit-red":
        result = publisher.commit_red()
    elif args.action == "push-red":
        result = publisher.push("red")
    elif args.action == "create-draft":
        result = publisher.create_draft()
    elif args.action == "observe-red":
        if args.run_id is None:
            parser.error("observe-red requires run-id")
        result = publisher.observe_hosted("red", args.run_id)
    elif args.action == "commit-green":
        result = publisher.commit_green()
    elif args.action == "push-green":
        result = publisher.push("green")
    elif args.action == "observe-green":
        if args.run_id is None:
            parser.error("observe-green requires run-id")
        result = publisher.observe_hosted("green", args.run_id)
    elif args.action == "commit-attestation":
        if args.manifest is None or args.attestation_scope is None:
            parser.error("commit-attestation requires manifest and attestation-scope")
        result = publisher.commit_attestation(args.manifest.read_bytes(), args.attestation_scope)
    elif args.action == "push-attestation":
        result = publisher.push("attestation")
    elif args.action == "finish":
        result = publisher.finish()
    else:
        result = publisher.reconcile()
    print(json.dumps(result, sort_keys=True, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (graph.GraphError, OSError, ValueError, KeyError, TypeError) as error:
        print("graph publication refused: " + str(error), file=sys.stderr)
        raise SystemExit(2) from error
