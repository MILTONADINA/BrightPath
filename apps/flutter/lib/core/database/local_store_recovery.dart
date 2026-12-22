import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';

import 'app_database.dart';
import 'local_store_files.dart';
import 'local_store_key.dart';

/// ADR-011 decision 6. Only foreground startup may erase an unreadable store.
/// Background opens remain fail-closed, never deleting an active user's work.
class LocalStoreRecovery {
  LocalStoreRecovery({required this.files, required this.custodian});

  final LocalStoreFiles files;
  final LocalStoreKeyCustodian custodian;
  File get noticeFile => File('${files.main.path}.loss-notice');
  bool noticePending = false;

  /// The journal contains only phase, cause and time, never a principal or work.
  /// A pending purge is resumed even if an interrupted erase removed the key.
  Future<AppDatabase> open(Future<AppDatabase> Function() openDatabase) async {
    final phase = await _phase();
    noticePending = phase != null;
    if (phase == 'purge') await _purge();
    try {
      return await openDatabase();
    } on LocalStoreKeyLoss {
      await _record('purge');
      noticePending = true;
      await _purge();
      // One new store only. No guessed key, plaintext or repeated open loop.
      return openDatabase();
    }
  }

  Future<String?> _phase() async {
    if (!await noticeFile.exists()) return null;
    final data = jsonDecode(await noticeFile.readAsString());
    if (data is! Map ||
        data['cause'] != 'keyLoss' ||
        !['purge', 'notice'].contains(data['phase'])) {
      throw const FormatException('Local store recovery journal is unreadable');
    }
    return data['phase'] as String;
  }

  Future<void> _record(String phase) async {
    // Atomic replace: a crash cannot turn a partial notice into admission.
    final pending = File('${noticeFile.path}.pending');
    await pending.writeAsString(
      jsonEncode({
        'cause': 'keyLoss',
        'phase': phase,
        'at': DateTime.now().toUtc().toIso8601String(),
      }),
      flush: true,
    );
    await pending.rename(noticeFile.path);
  }

  Future<void> _purge() async {
    // Even a previously authorized erase waits for first unlock/adapter access.
    try {
      await custodian.read();
    } on LocalStoreKeyLoss {
      // A permanently malformed entry is the reason for erasure, not a lock.
    }
    await custodian.delete();
    if (await custodian.read() != null) {
      throw const LocalStoreKeyUnavailable('deleted store entry survived');
    }
    await files.purge();
    await _record('notice');
  }

  /// Explicit acknowledgement only, after the fresh store opens. This is not
  /// a claim that every server dataset has already been downloaded.
  Future<void> acknowledge() async {
    if (await _phase() != 'notice') {
      throw StateError('Local store recovery has not completed');
    }
    await noticeFile.delete();
    noticePending = false;
  }
}

Future<({AppDatabase database, LocalStoreRecovery recovery})>
    openStartupLocalStore() async {
  final directory = await getApplicationDocumentsDirectory();
  final custodian = SecureLocalStoreKeyCustodian();
  final recovery = LocalStoreRecovery(
    files: LocalStoreFiles(File('${directory.path}/brightpath.sqlite')),
    custodian: custodian,
  );
  try {
    final database = await recovery.open(
      () => AppDatabase.open(
        custodian: custodian,
        directoryResolver: () async => directory,
      ),
    );
    return (database: database, recovery: recovery);
  } catch (_) {
    if (recovery.noticePending) throw const LocalStoreRecoveryInterrupted();
    rethrow;
  }
}
