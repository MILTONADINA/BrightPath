import 'dart:async';
import 'dart:collection';
import 'dart:isolate';
import 'dart:ui' show IsolateNameServer;

import 'package:flutter/foundation.dart' show visibleForTesting;

part 'native_session_isolate_coordinator.dart';
part 'native_session_isolate_reclaim.dart';

/// ADR-012 4.4 (F3): the process-wide mutex that serializes session refresh
/// across Flutter isolates (foreground engine, WorkManager/BGTask engines).
///
/// POSIX advisory file locks are process-scoped, so two isolates of one
/// process can both hold an "exclusive" file lock. This named-SendPort actor
/// (the pattern of core/offline/sync_queue_isolate_lock.dart, with its own
/// name: that mutex is not reentrant and a 401 inside a queue section would
/// deadlock on a shared one) serializes isolates before the OS file lock.
///
/// The lease also carries a memory-only hand-off: the holder may publish the
/// refresh token it persisted and the access token it got for it, and the
/// next holder receives them, so a waiter whose re-read finds that token can
/// use it without a provider call. Nothing here touches disk.
///
/// An engine that registered the actor retires it at shutdown
/// ([retireOwnedCoordinator]); a process that crashed leaves the name pointing
/// at a dead port. Silence alone never replaces it at once: [acquire] fails
/// closed (INV-SEC-025: keep everything, never sign out) until the whole
/// process has seen a full [leaseTimeout] of uninterrupted silence. A live
/// coordinator answers every command without awaiting and expires an
/// unreleased lease at [leaseTimeout], so silence for a whole lease window
/// means no live owner is left to protect — only then may the next acquirer
/// reclaim the name. Two live owners stay impossible: a coordinator holding a
/// lease answers, and a stalled owner has already lost its lease.
class NativeSessionIsolateMutex {
  NativeSessionIsolateMutex({
    String name = defaultName,
    Duration attemptTimeout = const Duration(seconds: 3),
    int attempts = 3,
    Duration reclaimSilence = leaseTimeout,
  })  : _name = name,
        _attemptTimeout = attemptTimeout,
        _attempts = attempts,
        _reclaimSilence = reclaimSilence;

  static const defaultName = 'brightpath.native-session.mutex.v1';

  /// Longer than the worst-case provider call (3 x 15 s Dio timeouts).
  static const leaseTimeout = Duration(minutes: 2);
  static final Map<SendPort, _Coordinator> _owned = {};

  final String _name;
  final Duration _attemptTimeout;
  final int _attempts;
  final Duration _reclaimSilence;

  /// When this isolate first probed [port] without any answer.
  final Map<SendPort, DateTime> _silentSince = {};

  Future<NativeSessionLease> acquire() async {
    for (var attempt = 0; attempt < _attempts; attempt++) {
      final port = _coordinatorPort();
      if (_silenceReached(port)) {
        _reclaimSilent(port);
        continue;
      }
      final token = Capability();
      final local = _owned[port];
      final outcome = local != null
          ? await _localGrant(local, token)
          : await _remoteGrant(port, token);
      if (outcome.granted) {
        _silentSince.remove(port);
        return NativeSessionLease._(port, token, outcome.handoff);
      }
      if (outcome.answered) {
        _silentSince.remove(port);
      } else {
        _silentSince.putIfAbsent(port, DateTime.now);
      }
    }
    throw const NativeSessionMutexUnavailable();
  }

  /// A local grant is a plain Completer, so it stays in the caller's zone.
  Future<_Attempt> _localGrant(_Coordinator local, Capability token) async {
    final handoff = await local
        .acquire(token)
        .timeout(_attemptTimeout, onTimeout: () => null);
    if (handoff != null) return _Attempt(granted: true, handoff: handoff);
    local.cancel(token);
    return const _Attempt(granted: false, answered: true);
  }

  /// Any reply — even a rejection — proves the actor is alive.
  Future<_Attempt> _remoteGrant(SendPort port, Capability token) async {
    final replies = ReceivePort();
    try {
      port.send(<Object>['acquire', token, replies.sendPort]);
      final reply = await replies.first.timeout(
        _attemptTimeout,
        onTimeout: () => null,
      );
      if (reply is List && reply.isNotEmpty && reply[0] == 'grant') {
        return _Attempt(granted: true, handoff: _Handoff.decode(reply));
      }
      port.send(<Object>['cancel', token]);
      return _Attempt(granted: false, answered: reply != null);
    } finally {
      replies.close();
    }
  }

  /// WorkManager destroys its engine when the task returns: drop the
  /// coordinator this isolate owns so the name never points at a dead port.
  /// Queued waiters are rejected (their retry elects a fresh coordinator)
  /// instead of hanging, and the name is removed first so that retry cannot
  /// re-enter the dying actor.
  static Future<void> retireOwnedCoordinator({String name = defaultName}) async {
    final port = IsolateNameServer.lookupPortByName(name);
    final coordinator = port == null ? null : _owned[port];
    if (coordinator == null) return;
    if (IsolateNameServer.lookupPortByName(name) == port) {
      IsolateNameServer.removePortNameMapping(name);
    }
    await coordinator.retire();
    _owned.remove(port);
    coordinator.close();
  }

  @visibleForTesting
  static void disposeForTesting(String name) {
    if (name == defaultName) throw StateError('production mutex');
    final port = IsolateNameServer.lookupPortByName(name);
    if (port != null) _owned.remove(port)?.close();
    IsolateNameServer.removePortNameMapping(name);
  }

  bool _silenceReached(SendPort port) =>
      _silenceReachedFor(_silentSince, port, _reclaimSilence);

  void _reclaimSilent(SendPort stale) =>
      _reclaimStalePort(_name, _silentSince, stale);

  SendPort _coordinatorPort() {
    final existing = IsolateNameServer.lookupPortByName(_name);
    if (existing != null) return existing;
    final raw = RawReceivePort(null, 'brightpath.native-session.mutex');
    final coordinator = _Coordinator(raw);
    raw
      ..handler = coordinator.handle
      ..keepIsolateAlive = false;
    if (IsolateNameServer.registerPortWithName(raw.sendPort, _name)) {
      // A concurrent reclaimer may already have dropped this fresh mapping;
      // only a port still registered under the name may act as coordinator.
      final registered = IsolateNameServer.lookupPortByName(_name);
      if (registered == raw.sendPort) {
        return (_owned[raw.sendPort] = coordinator).port;
      }
      raw.close();
      return registered ?? raw.sendPort;
    }
    raw.close();
    return IsolateNameServer.lookupPortByName(_name) ?? raw.sendPort;
  }
}

class NativeSessionMutexUnavailable implements Exception {
  const NativeSessionMutexUnavailable();

  @override
  String toString() => 'Native session mutex unavailable';
}

/// A held mutex lease plus the previous holder's memory-only hand-off.
class NativeSessionLease {
  NativeSessionLease._(this._port, this._token, _Handoff handoff)
      : handoffRefreshToken = handoff.refresh,
        handoffAccessToken = handoff.access;

  final SendPort _port;
  final Capability _token;
  final String? handoffRefreshToken;
  final String? handoffAccessToken;
  bool _released = false;

  /// Release; optionally publish the persisted refresh token and its access
  /// token for the next holder (memory only).
  void release({String? refreshToken, String? accessToken}) {
    if (_released) return;
    _released = true;
    final local = NativeSessionIsolateMutex._owned[_port];
    final handoff = _Handoff(refreshToken, accessToken);
    if (local != null) {
      local.release(_token, handoff);
    } else {
      _port.send(<Object?>['release', _token, ...handoff.encode()]);
    }
  }
}
