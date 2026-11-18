import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Native offline release-profile gate for preload, lease, retained reports
/// and cursor pull (feature 57, US-57.1 / US-57.4).
///
/// The native release profile stays disabled until the session-custody ADR is
/// accepted and proved (CLAUDE.md rule 3). This is deliberately a compile-time
/// `false` with no build flag: nothing in a shipped build can switch it on.
/// Tests and a future approved profile override [offlineProfileGateProvider].
const bool kNativeOfflineProfileEnabled = false;

/// Deny by default. Every preload, renewal, pull and retained-report read
/// checks this before touching the network or the local store.
final offlineProfileGateProvider =
    Provider<bool>((ref) => kNativeOfflineProfileEnabled);

/// Thrown when an operation is attempted while the profile is disabled.
class OfflineProfileDisabled implements Exception {
  const OfflineProfileDisabled();
  @override
  String toString() => 'OfflineProfileDisabled: native offline profile is off';
}
