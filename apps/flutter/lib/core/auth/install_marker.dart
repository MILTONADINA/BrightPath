import 'dart:io';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'app_secure_storage.dart';

/// ADR-012 section 3 / OWNER-NATIVE-001 item 3: reinstall purge.
///
/// iOS Keychain items can survive an uninstall (T5). The install marker is a
/// non-secret file in the app sandbox, which uninstall removes; a missing
/// marker therefore means "fresh install or reinstall" and every secure-storage
/// entry (credential, identity, fence, quarantine, database key, revocation
/// capability) is deleted BEFORE Auth is admitted.
abstract interface class InstallMarker {
  Future<bool> exists();
  Future<void> write();
}

/// The sandbox file implementation. [directory] is the app support directory
/// in production (`path_provider`), injected so tests use a temp directory.
class SandboxInstallMarker implements InstallMarker {
  SandboxInstallMarker(this.directory);

  final Future<Directory> Function() directory;

  static const fileName = 'brightpath_install_marker';

  Future<File> _file() async => File('${(await directory()).path}/$fileName');

  @override
  Future<bool> exists() async => (await _file()).exists();

  @override
  Future<void> write() async {
    final file = await _file();
    await file.parent.create(recursive: true);
    await file.writeAsString('1', flush: true);
  }
}

/// Thrown when entries remain after the reinstall purge; Auth must not start.
class ReinstallPurgeIncomplete implements Exception {
  const ReinstallPurgeIncomplete(this.remaining);
  final int remaining;
  @override
  String toString() => 'ReinstallPurgeIncomplete($remaining entries remain)';
}

/// Delete every secure-storage entry when the install marker is missing, then
/// write the marker. Returns true when a purge ran. If the delete throws or any
/// entry remains, no marker is written and the error propagates, so the next
/// launch retries instead of admitting Auth over leftover credentials.
Future<bool> purgeSecureStorageOnReinstall({
  required FlutterSecureStorage storage,
  required InstallMarker marker,
}) async {
  if (await marker.exists()) return false;
  await storage.deleteAll();
  // Pre-R95 items carry another Keychain accessibility, which is part of the
  // item query; purge them too.
  await storage.deleteAll(iOptions: legacyWhenUnlockedIOSOptions);
  final remaining = await storage.readAll();
  if (remaining.isNotEmpty) throw ReinstallPurgeIncomplete(remaining.length);
  final legacyRemaining = await storage.readAll(
    iOptions: legacyWhenUnlockedIOSOptions,
  );
  if (legacyRemaining.isNotEmpty) {
    throw ReinstallPurgeIncomplete(legacyRemaining.length);
  }
  await marker.write();
  return true;
}

/// Run the reinstall purge, then [admitAuth] (e.g. provider initialization).
/// Production bootstrap runs the same purge before migration and provider init.
Future<T> admitAuthAfterReinstallPurge<T>({
  required FlutterSecureStorage storage,
  required InstallMarker marker,
  required Future<T> Function() admitAuth,
}) async {
  await purgeSecureStorageOnReinstall(storage: storage, marker: marker);
  return admitAuth();
}
