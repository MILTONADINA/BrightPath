import 'dart:async';
import 'dart:collection';
import 'dart:isolate';
import 'dart:ui' show IsolateNameServer;

import 'package:flutter/foundation.dart' show visibleForTesting;

part 'native_session_isolate_coordinator.dart';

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
/// An unresponsive or dead coordinator is never replaced here: silence does
/// not prove death, and electing a second coordinator could let two isolates
/// rotate one refresh token. [acquire] throws instead; the caller treats that
/// as an indeterminate refresh (INV-SEC-025: keep everything, never sign out).
class NativeSessionIsolateMutex {
  NativeSessionIsolateMutex({
    String name = defaultName,
    Duration attemptTimeout = const Duration(seconds: 3),
    int attempts = 3,
  })  : _name = name,
        _attemptTimeout = attemptTimeout,
        _attempts = attempts;

  static const defaultName = 'brightpath.native-session.mutex.v1';

  /// Longer than the worst-case provider call (3 x 15 s Dio timeouts).
  static const leaseTimeout = Duration(minutes: 2);
  static final Map<SendPort, _Coordinator> _owned = {};

  final String _name;
  final Duration _attemptTimeout;
  final int _attempts;

  Future<NativeSessionLease> acquire() async {
    for (var attempt = 0; attempt < _attempts; attempt++) {
      final port = _coordinatorPort();
      final token = Capability();
      final local = _owned[port];
      if (local != null) {
        final handoff = await local
            .acquire(token)
            .timeout(_attemptTimeout, onTimeout: () => null);
        if (handoff != null) return NativeSessionLease._(port, token, handoff);
        local.cancel(token);
        continue;
      }
      final replies = ReceivePort();
      try {
        port.send(<Object>['acquire', token, replies.sendPort]);
        final grant = await replies.first.timeout(
          _attemptTimeout,
          onTimeout: () => null,
        );
        if (grant is List && grant.isNotEmpty && grant[0] == 'grant') {
          return NativeSessionLease._(port, token, _Handoff.decode(grant));
        }
        port.send(<Object>['cancel', token]);
      } finally {
        replies.close();
      }
    }
    throw const NativeSessionMutexUnavailable();
  }

  /// WorkManager destroys its engine when the task returns: drop an idle
  /// coordinator this isolate owns so the name never points at a dead port.
  static void retireOwnedCoordinator({String name = defaultName}) {
    final port = IsolateNameServer.lookupPortByName(name);
    final coordinator = port == null ? null : _owned[port];
    if (coordinator == null || coordinator.busy) return;
    IsolateNameServer.removePortNameMapping(name);
    _owned.remove(port)?.close();
  }

  @visibleForTesting
  static void disposeForTesting(String name) {
    if (name == defaultName) throw StateError('production mutex');
    final port = IsolateNameServer.lookupPortByName(name);
    if (port != null) _owned.remove(port)?.close();
    IsolateNameServer.removePortNameMapping(name);
  }

  SendPort _coordinatorPort() {
    final existing = IsolateNameServer.lookupPortByName(_name);
    if (existing != null) return existing;
    final raw = RawReceivePort(null, 'brightpath.native-session.mutex');
    final coordinator = _Coordinator(raw);
    raw
      ..handler = coordinator.handle
      ..keepIsolateAlive = false;
    if (IsolateNameServer.registerPortWithName(raw.sendPort, _name)) {
      return (_owned[raw.sendPort] = coordinator).port;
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
