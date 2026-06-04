import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Verify actual internet access by pinging the backend health endpoint.
/// Returns true only if the HEAD request succeeds within 2 seconds.
Future<bool> _verifyInternetAccess() async {
  try {
    final response = await Dio().head<void>(
      'https://brightpath-backend-delta.vercel.app/api/v1/health',
      options: Options(
        receiveTimeout: const Duration(seconds: 2),
        sendTimeout: const Duration(seconds: 2),
      ),
    );
    return response.statusCode == 200;
  } catch (_) {
    return false;
  }
}

/// Connectivity state provider — streams online/offline status
/// Used by sync service to trigger queue processing.
///
/// After connectivity_plus reports a network interface is available, a
/// lightweight HEAD request verifies actual internet access (handles captive
/// portals, broken DNS, etc.).
final connectivityProvider = StreamProvider<bool>((ref) async* {
  // Initial check
  final results = await Connectivity().checkConnectivity();
  final hasNetwork = results.any((r) => r != ConnectivityResult.none);
  if (!hasNetwork) {
    yield false;
  } else {
    yield await _verifyInternetAccess();
  }

  // Listen for changes
  await for (final results in Connectivity().onConnectivityChanged) {
    final hasNetwork = results.any((r) => r != ConnectivityResult.none);
    if (!hasNetwork) {
      yield false;
      continue;
    }
    // Verify actual internet access with a ping to the backend
    yield await _verifyInternetAccess();
  }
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
