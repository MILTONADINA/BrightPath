import 'dart:typed_data';

import 'package:drift/isolate.dart' show DriftRemoteException;
import 'package:sqlite3/sqlite3.dart' as sqlite;

import 'local_store_key.dart';

/// The keyed open of ADR-011 "Use", extracted from the Drift database so the
/// statement order is provable without a platform channel.

/// Raw-key form (`PRAGMA key`) is the first statement on the connection.
String localStoreKeyPragma(Uint8List key) {
  final hex = key.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return 'PRAGMA key = "x\'$hex\'"';
}

const localStoreBusyTimeoutPragma = 'PRAGMA busy_timeout = 30000';
const localStoreJournalModePragma = 'PRAGMA journal_mode = WAL';
const localStoreProveKeyRead = 'SELECT name FROM sqlite_master LIMIT 1';

/// The ordered steps of [applyLocalStoreOpen].
enum LocalStoreOpenStep {
  key,
  cipherVersion,
  busyTimeout,
  proveKeyRead,
  journalMode,
}

/// The keyed open, in execution order. `busy_timeout` runs before the read
/// that proves the key opens the file, so a transient `SQLITE_BUSY` from a
/// concurrent connection is never reported as key loss (ADR-011 "Failure
/// modes"); WAL runs only after the file is proven.
const localStoreOpenSequence = <LocalStoreOpenStep>[
  LocalStoreOpenStep.key,
  LocalStoreOpenStep.cipherVersion,
  LocalStoreOpenStep.busyTimeout,
  LocalStoreOpenStep.proveKeyRead,
  LocalStoreOpenStep.journalMode,
];

/// The ADR-011 "Use" statements: raw key, then the pragmas.
List<String> localStoreOpenStatements(Uint8List key) => [
      localStoreKeyPragma(key),
      localStoreBusyTimeoutPragma,
      localStoreJournalModePragma,
    ];

/// An empty `cipher_version` means plain SQLite was linked (ADR-011).
void requireCipherVersion(List<Map<String, Object?>> rows) {
  final version = rows.isEmpty ? null : rows.first['cipher_version'];
  if (version is! String || version.trim().isEmpty) {
    throw const LocalStoreCipherUnavailable();
  }
}

/// Refuses plain SQLite before a key or file is touched (ADR-011).
void requireEncryptedBuild() {
  final probe = sqlite.sqlite3.openInMemory();
  try {
    requireCipherVersion(probe.select('PRAGMA cipher_version'));
  } finally {
    probe.close();
  }
}

/// The SQLite failure behind an open error, also when drift's background
/// isolate reports it as a [DriftRemoteException] (the production executor).
sqlite.SqliteException? localStoreSqliteFailure(Object error) {
  if (error is sqlite.SqliteException) return error;
  if (error is DriftRemoteException && error.remoteCause is sqlite.SqliteException) {
    return error.remoteCause as sqlite.SqliteException;
  }
  return null;
}

/// ADR-011 decision 6 and "Wrong key or corrupted page": only a rejection of
/// the file itself is key loss. A locked, full or failing disk defers instead.
bool isLocalStoreKeyRejection(Object error) {
  final failure = localStoreSqliteFailure(error);
  if (failure == null) return false;
  return failure.resultCode == sqlite.SqlError.SQLITE_NOTADB ||
      failure.resultCode == sqlite.SqlError.SQLITE_CORRUPT;
}

void applyLocalStoreOpen(sqlite.Database database, Uint8List key) {
  for (final step in localStoreOpenSequence) {
    switch (step) {
      case LocalStoreOpenStep.key:
        database.execute(localStoreKeyPragma(key));
      case LocalStoreOpenStep.cipherVersion:
        requireCipherVersion(database.select('PRAGMA cipher_version'));
      case LocalStoreOpenStep.busyTimeout:
        database.execute(localStoreBusyTimeoutPragma);
      case LocalStoreOpenStep.proveKeyRead:
        database.select(localStoreProveKeyRead);
      case LocalStoreOpenStep.journalMode:
        database.execute(localStoreJournalModePragma);
    }
  }
}
