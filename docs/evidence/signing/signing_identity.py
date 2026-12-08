"""Read-only identity checks. OpenSSH/Git read public files; Python never does."""
from __future__ import annotations

import os
from pathlib import Path
import re
import subprocess


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def verified_owner(result, principal, fingerprint):
    expected = f'Good "git" signature for {principal} with ED25519 key {fingerprint}'
    signatures = [line for line in result.stderr.splitlines() if line.startswith('Good "')]
    return result.returncode == 0 and signatures == [expected]


def ssh_public_info(*args):
    return subprocess.run(
        ["/usr/bin/ssh-keygen", *args], text=True, capture_output=True,
        env=dict(os.environ, LC_ALL="C"), check=False,
    )


def require_owner_key(path: Path, fingerprint: str):
    result = ssh_public_info("-l", "-E", "sha256", "-f", str(path))
    lines = result.stdout.splitlines()
    match = re.fullmatch(r"256 (SHA256:[A-Za-z0-9+/]{43}) .+ \(ED25519\)", lines[0]) if len(lines) == 1 else None
    require(result.returncode == 0 and not result.stderr and match is not None
            and match.group(1) == fingerprint,
            "public key/signers file must contain exactly one registered owner ED25519 key; refusing")


def require_owner_signers(path: Path, principal: str, fingerprint: str):
    # match-principals reads the actual principal field, not a spoofable key comment.
    result = ssh_public_info("-Y", "match-principals", "-I", principal, "-f", str(path))
    require(result.returncode == 0 and not result.stderr and result.stdout.splitlines() == [principal],
            "allowed-signers must contain exactly one entry for the exact owner principal; refusing")
    # Deliberately narrow input contract: one key entry total, not a general trust store.
    require_owner_key(path, fingerprint)
