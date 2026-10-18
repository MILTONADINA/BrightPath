#!/usr/bin/env python3
"""Overlay one landing slice of the integration branch onto a scratch worktree.

usage: build-slice-tree.py REPO TIP WORKTREE SLICE.tsv

REPO      the repository holding the integration branch
TIP       the integration commit to read file contents from
WORKTREE  an existing checkout (normally `git worktree add --detach DIR <base>`)
SLICE.tsv protected-paths.tsv or ordinary-paths.tsv from this directory

Each row of the slice is written into WORKTREE (status A or M) or removed from it
(status D), so WORKTREE becomes "base plus that slice and nothing else". Run
gates-subset.py on the result to see what each landing step would look like to
the required checks before any pull request or transaction exists.
"""
import os
import subprocess
import sys

repo, tip, worktree, slice_tsv = sys.argv[1:5]


def git(*args):
    return subprocess.run(['git', '-C', repo, *args], check=True, capture_output=True).stdout


written = removed = 0
for index, line in enumerate(open(slice_tsv, encoding='utf-8')):
    if index == 0 and line.startswith('status\t'):
        continue
    fields = line.rstrip('\n').split('\t')
    if len(fields) < 2 or not fields[0]:
        continue
    status, path = fields[0], fields[1]
    destination = os.path.join(worktree, path)
    if status == 'D':
        if os.path.lexists(destination):
            os.remove(destination)
        removed += 1
        continue
    os.makedirs(os.path.dirname(destination), exist_ok=True)
    mode = git('ls-tree', tip, '--', path).split()[0].decode()
    content = git('show', f'{tip}:{path}')
    if os.path.lexists(destination):
        os.remove(destination)
    if mode == '120000':
        os.symlink(content.decode(), destination)
    else:
        with open(destination, 'wb') as handle:
            handle.write(content)
        os.chmod(destination, 0o755 if mode == '100755' else 0o644)
    written += 1
print(f'{written} paths written, {removed} removed in {worktree}')
