import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_client.dart';
import '../auth/auth_service.dart';
import 'capability_projection.dart';
import 'capability_projection_source.dart';

/// Riverpod wiring for the native capability projection (feature 41 FR-009).
///
/// The projection is held in memory only and is re-fetched when the
/// principal changes and when it reaches [capabilityMaxAgeProvider]. While it
/// loads, fails or ages out, it admits nothing (fail closed).

/// Wall clock in epoch milliseconds; overridden in tests.
final capabilityClockProvider = Provider<int Function()>(
  (ref) => () => DateTime.now().millisecondsSinceEpoch,
);

/// The projection source: the bounded `GET /me/capabilities?surface=native`
/// fetcher over the authenticated NestJS [ApiClient] (feature-41 FR-009).
///
/// The ids it returns stay unusable while every route rule carries
/// `operationId: null`, so registering a real read does not admit a single
/// destination by itself. [MobileApiCapabilityProjectionSource] remains the
/// documented follow-up for the generated mobile projection.
final capabilityProjectionSourceProvider = Provider<CapabilityProjectionSource>(
  (ref) => ApiCapabilityProjectionSource(
    client: ref.watch(apiClientProvider),
    clockMs: ref.watch(capabilityClockProvider),
  ),
);

/// Upper bound on projection age before it stops admitting anything.
///
/// The spec fixes no number (OPEN QUESTION in the stage notes); this bound is
/// a client-side freshness ceiling, not an authority, and NestJS still
/// decides every request.
final capabilityMaxAgeProvider = Provider<Duration>(
  (ref) => const Duration(minutes: 5),
);

/// The signed-in principal, or null while signed out or mid-ceremony. Only
/// identity fields are selected, so a routine token refresh does not refetch.
final capabilityPrincipalProvider = Provider<CapabilityPrincipal?>((ref) {
  final key = ref.watch(
    authProvider.select(
      (s) => (s.status, s.user?.id, s.tenantId, s.organizationId),
    ),
  );
  final (status, userId, tenantId, organizationId) = key;
  if (status != AuthStatus.authenticated) return null;
  if (userId == null || tenantId == null) return null;
  return CapabilityPrincipal(
    userId: userId,
    tenantId: tenantId,
    organizationId: organizationId,
  );
});

final capabilityProjectionProvider = FutureProvider<CapabilityProjection>((
  ref,
) async {
  final principal = ref.watch(capabilityPrincipalProvider);
  if (principal == null) {
    return const CapabilityProjection.unavailable(
      CapabilityReasonCodes.notSignedIn,
    );
  }
  final source = ref.watch(capabilityProjectionSourceProvider);
  final maxAge = ref.watch(capabilityMaxAgeProvider);
  final timer = Timer(maxAge, ref.invalidateSelf);
  ref.onDispose(timer.cancel);
  try {
    return await source.load(principal);
  } catch (_) {
    return const CapabilityProjection.unavailable(
      CapabilityReasonCodes.loadFailed,
    );
  }
});

/// The projection to decide with right now: loading or error admit nothing.
CapabilityProjection currentCapabilityProjection(
  AsyncValue<CapabilityProjection> value,
) {
  if (value.hasError) {
    return const CapabilityProjection.unavailable(
      CapabilityReasonCodes.loadFailed,
    );
  }
  return value.value ??
      const CapabilityProjection.unavailable(CapabilityReasonCodes.loading);
}

/// The evaluation context for the current principal and clock.
CapabilityContext capabilityContextOf(
  CapabilityPrincipal? principal,
  int Function() clockMs,
  Duration maxAge,
) =>
    CapabilityContext(
      principal: principal,
      nowMs: clockMs(),
      maxAgeMs: maxAge.inMilliseconds,
    );

/// Projection and context together, for widgets.
typedef CapabilitySnapshot = ({
  CapabilityProjection projection,
  CapabilityContext context,
});

CapabilitySnapshot watchCapabilitySnapshot(WidgetRef ref) => (
      projection: currentCapabilityProjection(
        ref.watch(capabilityProjectionProvider),
      ),
      context: capabilityContextOf(
        ref.watch(capabilityPrincipalProvider),
        ref.watch(capabilityClockProvider),
        ref.watch(capabilityMaxAgeProvider),
      ),
    );

CapabilitySnapshot readCapabilitySnapshot(Ref ref) => (
      projection: currentCapabilityProjection(
        ref.read(capabilityProjectionProvider),
      ),
      context: capabilityContextOf(
        ref.read(capabilityPrincipalProvider),
        ref.read(capabilityClockProvider),
        ref.read(capabilityMaxAgeProvider),
      ),
    );
