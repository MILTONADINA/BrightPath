import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Connectivity state provider — streams online/offline status
/// Used by sync service to trigger queue processing
final connectivityProvider = StreamProvider<bool>((ref) async* {
  // Initial check
  final results = await Connectivity().checkConnectivity();
  yield !results.contains(ConnectivityResult.none);

  // Listen for changes
  await for (final results in Connectivity().onConnectivityChanged) {
    yield !results.contains(ConnectivityResult.none);
  }
});

/// Simple boolean provider for quick checks
final isOnlineProvider = Provider<bool>((ref) {
  return ref.watch(connectivityProvider).when(
    data: (isOnline) => isOnline,
    loading: () => true, // Assume online until proven otherwise
    error: (_, __) => true,
  );
});
