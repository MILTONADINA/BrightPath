import 'dart:ui';

import 'package:flutter/foundation.dart';

import 'sentry_scrub_fields.dart';

/// Global error handlers (INV-SEC-045). Exception text can carry student or
/// child data and the device log is not private, so release builds log the
/// exception type only, for both framework and platform errors. Debug and
/// profile builds keep the full output for developers.
///
/// [releaseMode], [present], [log] and [capture] are injectable for tests.
FlutterExceptionHandler flutterErrorHandler({
  required void Function(Object error, StackTrace? stack) capture,
  bool releaseMode = kReleaseMode,
  FlutterExceptionHandler? present,
  void Function(String message) log = _defaultLog,
}) =>
    (FlutterErrorDetails details) {
      if (releaseMode) {
        log('Flutter error: ${sentryLogLabel(details.exception)}');
      } else {
        (present ?? FlutterError.presentError)(details);
      }
      capture(details.exception, details.stack);
    };

ErrorCallback platformErrorHandler({
  required void Function(Object error, StackTrace? stack) capture,
  bool releaseMode = kReleaseMode,
  void Function(String message) log = _defaultLog,
}) =>
    (Object error, StackTrace stack) {
      // Stack traces carry no exception text; outside release builds the
      // full error is useful and stays.
      log(
        releaseMode
            ? 'Unhandled error: ${sentryLogLabel(error)}'
            : 'Unhandled error: ${sentryLogLabel(error)}\n$stack',
      );
      capture(error, stack);
      return true;
    };

/// Installs both global handlers. `main.dart` calls only this, so the wiring
/// that keeps exception text out of the device log is covered by tests.
/// [dispatcher] and [setFlutterOnError] are injectable for tests.
void installGlobalErrorHandlers({
  required void Function(Object error, StackTrace? stack) capture,
  bool releaseMode = kReleaseMode,
  void Function(String message) log = _defaultLog,
  PlatformDispatcher? dispatcher,
  void Function(FlutterExceptionHandler? handler)? setFlutterOnError,
}) {
  final flutterHandler = flutterErrorHandler(
    capture: capture,
    releaseMode: releaseMode,
    log: log,
  );
  if (setFlutterOnError != null) {
    setFlutterOnError(flutterHandler);
  } else {
    FlutterError.onError = flutterHandler;
  }
  (dispatcher ?? PlatformDispatcher.instance).onError = platformErrorHandler(
    capture: capture,
    releaseMode: releaseMode,
    log: log,
  );
}

void _defaultLog(String message) => debugPrint(message);
