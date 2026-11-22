// ADR-011 "Failure modes" and the open-state matrix: only a genuine key
// rejection may enter the destructive key-loss path. A transient store error
// (locked, I/O, full disk) defers the open and purges nothing, and the pragmas
// that make the proving read patient run before that read.

import 'dart:io';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/local_store_key.dart';
import 'package:brightpath/core/database/local_store_open.dart';
import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqlite3/sqlite3.dart' as sqlite;

final _key = Uint8List.fromList(List<int>.generate(32, (i) => i + 1));

class _FixedKeyCustodian implements LocalStoreKeyCustodian {
  _FixedKeyCustodian(this.key);

  final Uint8List key;

  @override
  Future<Uint8List?> read() async => key;

  @override
  Future<Uint8List> createVerified() async => throw StateError('not expected');

  @override
  Future<void> delete() async {}
}

QueryExecutor _failingConnection(
  File file,
  Uint8List key,
  sqlite.SqliteException failure,
) =>
    NativeDatabase(file, setup: (_) => throw failure);

void main() {
  group('ADR-011 "Failure modes" — open error classification', () {
    late Directory directory;
    late File file;

    setUp(() async {
      directory = await Directory.systemTemp.createTemp('bp-open-failure-');
      file = File('${directory.path}/brightpath.sqlite')
        ..writeAsBytesSync(List<int>.filled(64, 7));
    });

    tearDown(() => directory.delete(recursive: true));

    /// The admission error, or null when the open succeeded.
    Future<Object?> openFailure(sqlite.SqliteException failure) async {
      try {
        final database = await AppDatabase.open(
          custodian: _FixedKeyCustodian(_key),
          directoryResolver: () async => directory,
          backupExcluder: (_) async {},
          connectionFactory: (f, k) => _failingConnection(f, k, failure),
        );
        await database.close();
        return null;
      } catch (error) {
        return error;
      }
    }

    test(
        'ADR-011 "Failure modes": a transient locked store defers the open, '
        'never key loss, and purges nothing', () async {
      final error = await openFailure(
        sqlite.SqliteException(
          extendedResultCode: sqlite.SqlError.SQLITE_BUSY,
          message: 'database is locked',
        ),
      );

      expect(error, isA<LocalStoreOpenDeferred>());
      expect(error, isA<LocalStoreKeyException>());
      expect(file.existsSync(), isTrue);
      expect(file.lengthSync(), 64);
    });

    test(
        'ADR-011 "Failure modes": an I/O failure defers the open, never key '
        'loss', () async {
      final error = await openFailure(
        sqlite.SqliteException(
          extendedResultCode: sqlite.SqlError.SQLITE_IOERR,
          message: 'disk I/O error',
        ),
      );

      expect(error, isA<LocalStoreOpenDeferred>());
      expect(file.existsSync(), isTrue);
    });

    test(
        'ADR-011 decision 6: a not-a-database rejection is key loss (the one '
        'case that may purge and resync)', () async {
      final error = await openFailure(
        sqlite.SqliteException(
          extendedResultCode: sqlite.SqlError.SQLITE_NOTADB,
          message: 'file is not a database',
        ),
      );

      expect(error, isA<LocalStoreKeyLoss>());
    });

    test(
        'ADR-011 "Wrong key or corrupted page": a corrupt page is key loss, '
        'not a deferral', () async {
      final error = await openFailure(
        sqlite.SqliteException(
          extendedResultCode: sqlite.SqlError.SQLITE_CORRUPT,
          message: 'database disk image is malformed',
        ),
      );

      expect(error, isA<LocalStoreKeyLoss>());
    });

    test(
        'ADR-011 "Use": the open sequence sets busy_timeout before the read '
        'that proves the key and before WAL', () {
      final statements = localStoreOpenStatements(_key);
      const sequence = localStoreOpenSequence;

      expect(statements[1], startsWith('PRAGMA busy_timeout'));
      expect(statements[2], startsWith('PRAGMA journal_mode'));
      expect(
        sequence.indexOf(LocalStoreOpenStep.busyTimeout),
        lessThan(sequence.indexOf(LocalStoreOpenStep.proveKeyRead)),
      );
      expect(
        sequence.indexOf(LocalStoreOpenStep.proveKeyRead),
        lessThan(sequence.indexOf(LocalStoreOpenStep.journalMode)),
      );
      expect(sequence.first, LocalStoreOpenStep.key);
      expect(sequence[1], LocalStoreOpenStep.cipherVersion);
    });
  });
}
