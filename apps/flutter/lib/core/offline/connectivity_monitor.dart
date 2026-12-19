import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart' show apiClientProvider;
import '../api/api_endpoint.dart';
import 'authenticated_reachability.dart';
import 'sync_principal.dart';

/// The URL the health-ping hits. Derived from the same compile-time
/// `API_BASE_URL` define ApiClient reads (which includes the `/api/v1`
/// prefix), so a custom/staging backend is pinged instead of prod. Falls back
/// to the production endpoint when the define is unset. The same HTTPS-only
/// validator applies to health checks and business requests.
String healthCheckUrl() {
  final base = configuredApiBaseUrl();
  // Strip a trailing slash so we don't produce `//health`.
  final normalized =
      base.endsWith('/') ? base.substring(0, base.length - 1) : base;
  return '$normalized/health';
}

/// One health ping with the given [timeout]. Injectable for tests.
typedef HealthPing = Future<bool> Function(Duration timeout);

/// Injectable delay (tests pass an immediate/no-op wait).
typedef Wait = Future<void> Function(Duration delay);

/// Consecutive ping failures required before declaring offline. A SINGLE slow
/// response (>2 s on a healthy-but-slow 3G link — the target environment) must
/// never be authoritative.
const int kPingFailureThreshold = 2;

/// First attempt is cheap; the confirmation attempt gets a longer timeout so a
/// slow-but-working link can prove itself.
const Duration kFirstPingTimeout = Duration(seconds: 2);
const Duration kConfirmPingTimeout = Duration(seconds: 6);
const Duration kPingRetryGap = Duration(milliseconds: 500);

Future<void> _realWait(Duration d) => Future<void>.delayed(d);

/// Verify actual internet access by pinging the backend health endpoint.
Future<bool> _verifyInternetAccess(Duration timeout) async {
  try {
    final response = await Dio().head<void>(
      healthCheckUrl(),
      options: Options(receiveTimeout: timeout, sendTimeout: timeout),
    );
    return response.statusCode == 200;
  } catch (_) {
    return false;
  }
}

/// Ping up to [kPingFailureThreshold] times; online unless ALL attempts fail.
/// Encodes the "consecutive failures before offline" rule in one testable spot.
Future<bool> probeWithRetry(HealthPing ping, {Wait wait = _realWait}) async {
  for (var attempt = 0; attempt < kPingFailureThreshold; attempt++) {
    final timeout = attempt == 0 ? kFirstPingTimeout : kConfirmPingTimeout;
    if (await ping(timeout)) return true;
    if (attempt < kPingFailureThreshold - 1) await wait(kPingRetryGap);
  }
  return false;
}

/// Delay before the next re-probe after [misses] consecutive offline verdicts
/// while an interface IS present: 5s, 10s, 20s, 40s, then a 60s cap — cheap on
/// a low-end device (one HEAD/min worst case), but recovery no longer depends
/// on a network-interface change event.
Duration offlineReprobeDelay(int misses) {
  final shift = misses < 4 ? misses : 4;
  final seconds = 5 << shift; // 5, 10, 20, 40, 80…
  return Duration(seconds: seconds > 60 ? 60 : seconds);
}

/// Online/offline stream with hysteresis + self-recovery. All I/O is
/// injectable so the state machine is unit-testable without platform channels.
///
/// - No interface → offline immediately (no pointless pinging; the interface
///   change event will re-trigger).
/// - Interface present → offline only after [kPingFailureThreshold]
///   consecutive ping failures ([probeWithRetry]).
/// - While offline WITH an interface, re-probes on capped backoff
///   ([offlineReprobeDelay]) so a stable-but-slow link recovers by itself.
/// - Emits only on state CHANGE (no rebuild churn on low-end devices).
Stream<bool> connectivityStatusStream({
  Future<List<ConnectivityResult>> Function()? checkInterfaces,
  Stream<List<ConnectivityResult>>? interfaceChanges,
  HealthPing? ping,
  Wait? wait,
}) {
  final check = checkInterfaces ?? () => Connectivity().checkConnectivity();
  final changes = interfaceChanges ?? Connectivity().onConnectivityChanged;
  final doPing = ping ?? _verifyInternetAccess;
  final doWait = wait ?? _realWait;

  final controller = StreamController<bool>();
  StreamSubscription<List<ConnectivityResult>>? sub;
  var closed = false;
  var generation = 0; // bumped per trigger; stale re-probe loops exit
  bool? last;

  void emit(bool value) {
    if (!closed && value != last) {
      last = value;
      controller.add(value);
    }
  }

  Future<void> evaluate(bool hasInterface) async {
    final gen = ++generation;
    if (!hasInterface) {
      emit(false);
      return;
    }
    var misses = 0;
    while (!closed && gen == generation) {
      if (await probeWithRetry(doPing, wait: doWait)) {
        emit(true);
        return;
      }
      emit(false);
      await doWait(offlineReprobeDelay(misses));
      misses++;
    }
  }

  controller.onListen = () async {
    sub = changes.listen((results) {
      evaluate(results.any((r) => r != ConnectivityResult.none));
    });
    final results = await check();
    // An interface-change event may already have superseded the initial check.
    if (generation == 0) {
      await evaluate(results.any((r) => r != ConnectivityResult.none));
    }
  };
  controller.onCancel = () async {
    closed = true;
    generation++; // stop any in-flight re-probe loop
    await sub?.cancel();
    await controller.close();
  };
  return controller.stream;
}

/// Connectivity state provider — streams online/offline status.
/// Feature 39 FR-002: interface events are only a hint; the online verdict
/// that routes queued writes comes from the bounded AUTHENTICATED probe
/// through the NestJS transport, never from the unauthenticated /health.
///
/// It is rebuilt (one fresh probe) only when the principal (user, tenant)
/// changes: signing in, signing out or switching principal. A verdict taken
/// for no principal or another one must not stand as this principal's
/// reachability until the backoff's next re-probe. Other auth changes (roles,
/// school, time zone) keep the running stream; the old stream's loop stops on
/// cancel.
final connectivityProvider = StreamProvider<bool>((ref) {
  ref.watch(syncPrincipalKeyProvider);
  final probe = apiClientAuthenticatedProbe(ref.read(apiClientProvider));
  return connectivityStatusStream(ping: authenticatedPing(probe));
});

/// Simple boolean provider for quick checks.
///
/// Defaults to offline (`false`) while connectivity is unknown (loading) or
/// could not be determined (error). Assuming offline until proven online
/// ensures writes are queued to the offline path rather than misrouted to the
/// network during indeterminate connectivity.
final isOnlineProvider = Provider<bool>((ref) {
  return ref.watch(connectivityProvider).when(
        data: (isOnline) => isOnline,
        loading: () => false, // Assume offline until proven online
        error: (e, s) => false,
      );
});
