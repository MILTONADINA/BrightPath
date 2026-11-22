import 'dart:io';

import 'package:flutter/services.dart';

/// ADR-011 Backup exclusion: exclude the directory before SQLite can create
/// companions, then reapply to existing files on every open. Failures propagate.
Future<void> excludeIosDatabaseBackup(
  File database, {
  MethodChannel channel = const MethodChannel('brightpath/backup_exclusion'),
  bool? isIos,
}) async {
  if (!(isIos ?? Platform.isIOS)) return;
  await channel.invokeMethod<void>('excludeDatabase', database.path);
}
