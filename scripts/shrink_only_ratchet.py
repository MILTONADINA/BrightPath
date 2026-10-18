#!/usr/bin/env python3
"""Rollback-safe, publication-CAS transitions for Python ratchet writers."""

from __future__ import annotations

from contextlib import contextmanager
from dataclasses import dataclass
import os
from pathlib import Path
import stat
import sys
import time
from typing import Iterator, Sequence


@dataclass(frozen=True)
class BaselineSnapshot:
    path: Path
    contents: bytes
    mode: int
    atime_ns: int
    mtime_ns: int
    stamp: tuple[int, int, int, int, int, int]


def _stamp(info: os.stat_result) -> tuple[int, int, int, int, int, int]:
    return (
        info.st_dev,
        info.st_ino,
        info.st_mode,
        info.st_size,
        info.st_mtime_ns,
        info.st_ctime_ns,
    )


def read_existing_snapshot(path: Path) -> BaselineSnapshot:
    # abspath normalizes the spelling without dereferencing the final path.
    # `Path.resolve()` would turn a symlinked reviewed baseline into its regular
    # target before lstat, silently defeating the no-symlink boundary.
    absolute = Path(os.path.abspath(path))
    before = absolute.lstat()
    if not stat.S_ISREG(before.st_mode):
        raise ValueError(f"reviewed baseline is not a regular file: {absolute}")
    contents = absolute.read_bytes()
    after = absolute.lstat()
    if not stat.S_ISREG(after.st_mode) or _stamp(before) != _stamp(after):
        raise ValueError(f"reviewed baseline changed while being read: {absolute}")
    return BaselineSnapshot(
        path=absolute,
        contents=contents,
        mode=stat.S_IMODE(after.st_mode),
        atime_ns=after.st_atime_ns,
        mtime_ns=after.st_mtime_ns,
        stamp=_stamp(after),
    )


def _atomic_replace(path: Path, contents: bytes, mode: int) -> None:
    temporary = path.with_name(
        f".{path.name}.ratchet-{os.getpid()}-{os.urandom(8).hex()}"
    )
    try:
        descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, mode)
        try:
            with os.fdopen(descriptor, "wb", closefd=False) as handle:
                handle.write(contents)
                handle.flush()
                os.fsync(handle.fileno())
        finally:
            os.close(descriptor)
        os.chmod(temporary, mode)
        os.replace(temporary, path)
    finally:
        try:
            temporary.unlink()
        except FileNotFoundError:
            pass


def _lock_directory(path: Path) -> Path:
    return path.with_name(f".{path.name}.ratchet-lock")


@contextmanager
def _publication_locks(paths: Sequence[Path]) -> Iterator[None]:
    token = f"{os.getpid()}-{os.urandom(16).hex()}\n"
    acquired: list[tuple[Path, Path]] = []
    try:
        for path in sorted({Path(os.path.abspath(item)) for item in paths}, key=str):
            directory = _lock_directory(path)
            try:
                directory.mkdir(mode=0o700)
            except FileExistsError as error:
                raise ValueError(
                    f"another ratchet-maintenance publication holds the exclusive lock: {path}"
                ) from error
            owner = directory / "owner"
            try:
                owner.write_text(token, encoding="utf-8")
                os.chmod(owner, 0o600)
            except Exception:
                try:
                    directory.rmdir()
                except OSError:
                    pass
                raise
            acquired.append((directory, owner))
        yield
    finally:
        failures = []
        for directory, owner in reversed(acquired):
            try:
                if owner.read_text(encoding="utf-8") != token:
                    failures.append(f"{directory}: lock ownership changed")
                    continue
                owner.unlink()
                directory.rmdir()
            except OSError as error:
                failures.append(f"{directory}: {error}")
        if failures and sys.exc_info()[0] is None:
            raise OSError("ratchet lock release failed: " + "; ".join(failures))


def _test_only_wait(marker: str) -> None:
    print(marker, flush=True)
    # The hostile CLI proof closes stdin after a concurrent stricter update.
    # This test seam can delay or fail publication, never approve wider debt.
    release_path = os.environ.get("BRIGHTPATH_TEST_RATCHET_RELEASE_PATH")
    if release_path:
        deadline = time.monotonic() + 10
        while not Path(release_path).exists():
            if time.monotonic() >= deadline:
                raise TimeoutError("timed out waiting for hostile-proof release")
            time.sleep(0.01)
        return
    sys.stdin.buffer.read()


def _test_only_pause_after_preparation() -> None:
    if os.environ.get("BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_PREPARE") == "1":
        _test_only_wait("RATCHET_PREPARED")


def publish_prepared_bundle(
    replacements: Sequence[tuple[BaselineSnapshot, bytes]],
) -> None:
    if not replacements:
        raise ValueError("ratchet publication requires at least one replacement")
    paths = [snapshot.path for snapshot, _contents in replacements]
    if len(set(paths)) != len(paths):
        raise ValueError("ratchet publication paths must be distinct")

    _test_only_pause_after_preparation()
    with _publication_locks(paths):
        for snapshot, _contents in replacements:
            live = read_existing_snapshot(snapshot.path)
            if live.contents != snapshot.contents or live.stamp != snapshot.stamp:
                raise ValueError(
                    "reviewed baseline changed after preparation; refusing a stale "
                    f"maintenance publication: {snapshot.path}"
                )

        attempted: list[
            tuple[BaselineSnapshot, bytes, BaselineSnapshot]
        ] = []
        try:
            for index, (snapshot, contents) in enumerate(replacements):
                _atomic_replace(snapshot.path, contents, snapshot.mode)
                published = read_existing_snapshot(snapshot.path)
                attempted.append((snapshot, contents, published))
                if (
                    index == 0
                    and os.environ.get("BRIGHTPATH_TEST_RATCHET_PAUSE_AFTER_FIRST") == "1"
                ):
                    _test_only_wait("RATCHET_FIRST_PUBLISHED")
                if (
                    index == 0
                    and os.environ.get("BRIGHTPATH_TEST_RATCHET_FAIL_AFTER_FIRST") == "1"
                ):
                    raise OSError(
                        "injected second paired-baseline replacement failure"
                    )
        except Exception as error:
            rollback_errors = []
            for snapshot, contents, published in reversed(attempted):
                try:
                    live = read_existing_snapshot(snapshot.path)
                    if live.contents != contents or live.stamp != published.stamp:
                        raise ValueError(
                            "published baseline changed concurrently; refusing to "
                            "overwrite it during rollback"
                        )
                    _atomic_replace(snapshot.path, snapshot.contents, snapshot.mode)
                    os.utime(
                        snapshot.path,
                        ns=(snapshot.atime_ns, snapshot.mtime_ns),
                    )
                except Exception as rollback_error:
                    rollback_errors.append(f"{snapshot.path}: {rollback_error}")
            suffix = (
                "; rollback failed: " + "; ".join(rollback_errors)
                if rollback_errors
                else "; originals restored"
            )
            raise OSError(
                f"paired baseline replacement failed ({error}){suffix}"
            ) from error


def publish_prepared(snapshot: BaselineSnapshot, contents: bytes) -> None:
    publish_prepared_bundle([(snapshot, contents)])
