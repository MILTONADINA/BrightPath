#!/usr/bin/env python3
"""Partition the integration branch's change set against the carrier base into the
two landing slices, exactly as the repository's own rules classify them.

usage: make_landing_lists.py REPO BASE TIP OUTDIR

Writes OUTDIR/protected-paths.tsv and OUTDIR/ordinary-paths.tsv (status, path;
renames are listed as a delete plus an add so a path list can be fed to
`git restore --pathspec-from-file` and `git rm --pathspec-from-file`).

A path is PROTECTED when the pull-request contract
(scripts/check-pr-spec-contract.mjs, governanceProtectedPath and its explicit
set) or the signed root (.github/branch-governance-root.json protected_paths)
names it; the `route` column says which routes can carry it.
"""
import json
import os
import subprocess
import sys

repo, base, tip, outdir = sys.argv[1:5]


def git(*args):
    return subprocess.check_output(['git', '-C', repo, *args], text=True)


root = json.loads(git('show', f'{tip}:.github/branch-governance-root.json'))
root_protected = root['protected_paths']
# check-pr-spec-contract.mjs: governanceProtectedPath() and PROTECTED_GOVERNANCE_PATHS
pr_prefixes = ('.github/workflows/', 'scripts/', '.claude/semgrep/')
pr_explicit = {
    '.cursor/rules/brightpath-masterpiece.mdc', '.github/branch-governance-root.json',
    '.github/branch-governance-maintenance.json', '.github/pull_request_template.md',
    '.github/workflows/branch-protection-check.yml', '.github/workflows/pr-spec-contract.yml',
    'scripts/test-verification-workflow-guards.py', 'scripts/check-pr-spec-contract.mjs',
    'scripts/check-pr-spec-contract.test.mjs', 'scripts/spec-clause-grammar.mjs',
    'scripts/branch-governance-maintenance.mjs', 'scripts/branch-governance-maintenance.test.mjs',
    'scripts/fixtures/github-ruleset-response.json', 'AGENTS.md', 'CLAUDE.md', 'CONTRIBUTING.md',
    'docs/architecture/MASTERPIECE_WORKFLOW.md',
    'docs/architecture/ADR/ADR-004-PROTECTED-BRANCH-GRAPH-PRESERVATION.md',
    'docs/ops/BRANCHING_STRATEGY.md',
}


def path_matches(path, entries):
    return any(path.startswith(e) if e.endswith('/') else path == e for e in entries)


def pr_protected(path):
    return path.startswith(pr_prefixes) or path in pr_explicit


def routes(path):
    pr = pr_protected(path)
    maint = path_matches(path, root_protected)
    if pr and maint:
        return 'maintenance-only'
    if pr and not maint:
        return 'NO-ROUTE (rejected by the PR contract, not in the signed root)'
    if maint:
        return 'either (PR or maintenance)'
    return 'ordinary'


rows = []
for line in git('diff', '--name-status', '--no-renames', base, tip).splitlines():
    status, path = line.split('\t', 1)
    rows.append((status, path))

protected, ordinary = [], []
for status, path in rows:
    r = routes(path)
    (ordinary if r == 'ordinary' else protected).append((status, path, r))

os.makedirs(outdir, exist_ok=True)
with open(os.path.join(outdir, 'protected-paths.tsv'), 'w') as f:
    f.write('status\tpath\troute\n')
    for s, p, r in sorted(protected, key=lambda x: x[1]):
        f.write(f'{s}\t{p}\t{r}\n')
with open(os.path.join(outdir, 'ordinary-paths.tsv'), 'w') as f:
    f.write('status\tpath\n')
    for s, p, _ in sorted(ordinary, key=lambda x: x[1]):
        f.write(f'{s}\t{p}\n')
print(f'{len(rows)} changed paths: {len(protected)} protected, {len(ordinary)} ordinary '
      f'({sum(1 for s, _, _ in ordinary if s == "D")} ordinary deletions)')
