import 'package:sentry_flutter/sentry_flutter.dart';

/// Stack-trace, exception and thread scrubbing (INV-SEC-038): frame
/// variables, exception values, mechanism data and thread names are dropped;
/// frame paths, SDK extras and debug-image paths are reduced.

/// Library URIs (`package:app/x.dart`) and bare file names are kept; anything
/// with a directory part (an on-device path) is not.
final RegExp _safeFileName = RegExp(
  r'^(?:(?:package|dart):[A-Za-z0-9_./-]{1,200}|[A-Za-z0-9_.-]{1,100})$',
);

SentryStackFrame _scrubFrame(SentryStackFrame f) => SentryStackFrame(
      fileName: f.fileName != null && _safeFileName.hasMatch(f.fileName!)
          ? f.fileName
          : null,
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

/// SDK identity reduced to name and version: the integration and package
/// lists can carry app-registered strings.
SdkVersion? scrubSentrySdk(SdkVersion? sdk) =>
    sdk == null ? null : SdkVersion(name: sdk.name, version: sdk.version);

/// Debug images keep only the identifiers symbolication needs; `name`,
/// `codeFile` and `debugFile` (on-device image paths) are removed, as is the
/// SDK info.
DebugMeta? scrubSentryDebugMeta(DebugMeta? meta) {
  if (meta == null) return null;
  return DebugMeta(
    images: [
      for (final i in meta.images)
        DebugImage(
          type: i.type,
          uuid: i.uuid,
          debugId: i.debugId,
          codeId: i.codeId,
          imageAddr: i.imageAddr,
          imageVmAddr: i.imageVmAddr,
          imageSize: i.imageSize,
          arch: i.arch,
          cpuType: i.cpuType,
          cpuSubtype: i.cpuSubtype,
        ),
    ],
  );
}

SentryThread scrubThread(SentryThread t) => SentryThread(
      id: t.id,
      crashed: t.crashed,
      current: t.current,
      stacktrace: _scrubTrace(t.stacktrace),
    );
