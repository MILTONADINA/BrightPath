import 'package:sentry_flutter/sentry_flutter.dart';

/// Stack-trace, exception and thread scrubbing (INV-SEC-038): frame
/// variables, exception values, mechanism data and thread names are dropped.

SentryStackFrame _scrubFrame(SentryStackFrame f) => SentryStackFrame(
      absPath: f.absPath,
      fileName: f.fileName,
      function: f.function,
      module: f.module,
      lineNo: f.lineNo,
      colNo: f.colNo,
      inApp: f.inApp,
      package: f.package,
      native: f.native,
      platform: f.platform,
      imageAddr: f.imageAddr,
      symbolAddr: f.symbolAddr,
      instructionAddr: f.instructionAddr,
      rawFunction: f.rawFunction,
      stackStart: f.stackStart,
    );

SentryStackTrace? _scrubTrace(SentryStackTrace? t) {
  if (t == null) return null;
  return t.copyWith(frames: t.frames.map(_scrubFrame).toList());
}

SentryException scrubException(SentryException x) {
  final m = x.mechanism;
  return SentryException(
    type: x.type,
    module: x.module,
    stackTrace: _scrubTrace(x.stackTrace),
    mechanism: m == null
        ? null
        : Mechanism(type: m.type, handled: m.handled, synthetic: m.synthetic),
    threadId: x.threadId,
    value: '',
  );
}

SentryThread scrubThread(SentryThread t) => SentryThread(
      id: t.id,
      crashed: t.crashed,
      current: t.current,
      stacktrace: _scrubTrace(t.stacktrace),
    );
