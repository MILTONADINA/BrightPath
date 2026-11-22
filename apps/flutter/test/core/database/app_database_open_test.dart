// ADR-011 decisions 1-6 and `INV-SEC-072`: the encrypted open and its
// fail-closed decisions. Host tests prove the key lifecycle and the refusal
// decisions only; device evidence (ADR-011 "Verification evidence", items 9-15)
// stays open and is not claimed here.

import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/local_store_key.dart';
import 'package:brightpath/core/database/local_store_open.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqlite3/sqlite3.dart' as sqlite;

final _key = Uint8List.fromList(List<int>.generate(32, (i) => i + 1));

const _plaintextHeader = 'SQLite format 3\u0000';

class _AbsentKeyCustodian implements LocalStoreKeyCustodian {
  _AbsentKeyCustodian(this.key);

  final Uint8List key;
  int created = 0;

  @override
  Future<Uint8List?> read() async => null;

  @override
  Future<Uint8List> createVerified() async {
    created++;
    return key;
  }

  @override
  Future<void> delete() async {}
}

class _FixedKeyCustodian implements LocalStoreKeyCustodian {
  _FixedKeyCustodian(this.key);

  final Uint8List key;
  int deleted = 0;

  @override
  Future<Uint8List?> read() async => key;

  @override
  Future<Uint8List> createVerified() async => throw StateError('not expected');

  @override
  Future<void> delete() async => deleted++;
}

class _RefusingCustodian implements LocalStoreKeyCustodian {
  _RefusingCustodian(this.failure);

  final LocalStoreKeyException failure;

  @override
  Future<Uint8List?> read() async => throw failure;

  @override
  Future<Uint8List> createVerified() async => throw failure;

  @override
  Future<void> delete() async {}
}

bool _isPlaintext(File file) {
  final bytes = file.readAsBytesSync();
  if (bytes.length < 16) return false;
  return String.fromCharCodes(bytes.take(16)) == _plaintextHeader;
}

void main() {
  group('ADR-011 "Use" — statement order and cipher check', () {
    test('ADR-011 "Use": PRAGMA key is the first statement, WAL after it', () {
      final statements = localStoreOpenStatements(_key);
      expect(statements.first, startsWith('PRAGMA key = "x\''));
      expect(statements.first, contains('0102030405'));
      expect(
        statements.indexWhere((s) => s.startsWith('PRAGMA journal_mode')),
        greaterThan(0),
      );
    });

    test('ADR-011 decision 2: the raw key form is 64 hex characters', () {
      final pragma = localStoreOpenStatements(_key).first;
      final hex = RegExp("x'([0-9a-f]+)'").firstMatch(pragma)!.group(1)!;
      expect(hex.length, 64);
      expect(hex, '0102030405060708090a0b0c0d0e0f10'
          '1112131415161718191a1b1c1d1e1f20');
    });

    test(
        'ADR-011 evidence item 2 / INV-SEC-072: an empty cipher_version '
        'fails closed', () {
      expect(
        () => requireCipherVersion(const []),
        throwsA(isA<LocalStoreCipherUnavailable>()),
      );
      expect(
        () => requireCipherVersion(const [
          {'cipher_version': ''},
        ]),
        throwsA(isA<LocalStoreCipherUnavailable>()),
      );
    });

    test(
        'ADR-011 decision 1: the app SQLite build reports a cipher_version '
        '(no plain link) and open() pre-flights it', () {
      final db = sqlite.sqlite3.openInMemory();
      addTearDown(db.close);
      final rows = db.select('PRAGMA cipher_version');
      expect(rows, isNotEmpty);
      expect(() => requireCipherVersion(rows), returnsNormally);
      expect(requireEncryptedBuild, returnsNormally);
    });

    test(
        'INV-SEC-072: a keyed open writes no plaintext SQLite header '
        '(host-level; device evidence is separate)', () async {
      final directory = await Directory.systemTemp.createTemp('bp-open-keyed-');
      addTearDown(() => directory.delete(recursive: true));
      final file = File('${directory.path}/brightpath.sqlite');

      final db = AppDatabase(
        NativeDatabase(file, setup: (raw) => applyLocalStoreOpen(raw, _key)),
      );
      addTearDown(db.close);
      await db.customSelect('SELECT 1').getSingle();

      expect(file.existsSync(), isTrue);
      expect(_isPlaintext(file), isFalse);
    });
  });

  group('ADR-011 "open-state matrix" — AppDatabase.open()', () {
    late Directory directory;

    setUp(() async {
      directory = await Directory.systemTemp.createTemp('bp-open-matrix-');
    });

    tearDown(() => directory.delete(recursive: true));

    test('ADR-011 Backup exclusion: exclude before creation and after open',
        () async {
      final existenceAtExclusion = <bool>[];
      final db = await AppDatabase.open(
        custodian: _AbsentKeyCustodian(_key),
        directoryResolver: () async => directory,
        backupExcluder: (file) async {
          expect(file.path, '${directory.path}/brightpath.sqlite');
          existenceAtExclusion.add(await file.exists());
        },
      );
      addTearDown(db.close);
      expect(existenceAtExclusion, [false, true]);
    });

    test('ADR-011 Backup exclusion: pre-open failure leaves key and file absent',
        () async {
      final custodian = _AbsentKeyCustodian(_key);
      await expectLater(
        AppDatabase.open(
          custodian: custodian,
          directoryResolver: () async => directory,
          backupExcluder: (_) async => throw StateError('exclusion refused'),
        ),
        throwsStateError,
      );
      expect(custodian.created, 0);
      expect(await File('${directory.path}/brightpath.sqlite').exists(), isFalse);
    });

    test('ADR-011 Backup exclusion: post-open failure refuses admission',
        () async {
      var exclusions = 0;
      await expectLater(
        AppDatabase.open(
          custodian: _AbsentKeyCustodian(_key),
          directoryResolver: () async => directory,
          backupExcluder: (_) async {
            if (++exclusions == 2) throw StateError('exclusion refused');
          },
        ),
        throwsStateError,
      );
      expect(exclusions, 2);
      final file = File('${directory.path}/brightpath.sqlite');
      expect(await file.exists(), isTrue);
      expect(_isPlaintext(file), isFalse);
    });

    test(
        'ADR-011 decision 5 / INV-SEC-024: a plaintext database is purged '
        'rather than refused, and is never opened as plaintext', () async {
      final file = File('${directory.path}/brightpath.sqlite')
        ..writeAsBytesSync('$_plaintextHeader${'x' * 512}'.codeUnits);
      final custodian = _AbsentKeyCustodian(_key);

      final db = await AppDatabase.open(
        custodian: custodian,
        directoryResolver: () async => directory,
      );
      addTearDown(db.close);
      await db.customSelect('SELECT count(*) AS c FROM sqlite_master').getSingle();

      expect(custodian.created, 1);
      expect(_isPlaintext(file), isFalse);
      expect(String.fromCharCodes(file.readAsBytesSync()), isNot(contains('xxxx')));
    });

    test(
        'ADR-011 open-state matrix: absent key with database files is key loss, '
        'and no replacement key is generated', () async {
      final file = File('${directory.path}/brightpath.sqlite')
        ..writeAsBytesSync(List<int>.filled(64, 7));
      final custodian = _AbsentKeyCustodian(_key);

      await expectLater(
        AppDatabase.open(
          custodian: custodian,
          directoryResolver: () async => directory,
        ),
        throwsA(isA<LocalStoreKeyLoss>()),
      );
      expect(custodian.created, 0);
      expect(file.existsSync(), isTrue);
      expect(_isPlaintext(file), isFalse);
    });

    test(
        'ADR-011 open-state matrix: an unreadable key defers the open and never '
        'purges', () async {
      final file = File('${directory.path}/brightpath.sqlite')
        ..writeAsBytesSync(List<int>.filled(64, 7));

      await expectLater(
        AppDatabase.open(
          custodian: _RefusingCustodian(
            const LocalStoreKeyUnavailable('locked'),
          ),
          directoryResolver: () async => directory,
        ),
        throwsA(isA<LocalStoreKeyUnavailable>()),
      );
      expect(file.existsSync(), isTrue);
    });

    test(
        'ADR-011 open-state matrix: absent key with absent files generates one '
        'key and opens (first install)', () async {
      final custodian = _AbsentKeyCustodian(_key);

      final db = await AppDatabase.open(
        custodian: custodian,
        directoryResolver: () async => directory,
      );
      addTearDown(db.close);
      await db.customSelect('SELECT count(*) AS c FROM sqlite_master')
          .getSingle();

      expect(custodian.created, 1);
      final file = File('${directory.path}/brightpath.sqlite');
      expect(file.existsSync(), isTrue);
      expect(_isPlaintext(file), isFalse);
    });

    test(
        'ADR-011 decision 6: a key that does not open the file is key loss, '
        'never a plaintext fallback', () async {
      final file = File('${directory.path}/brightpath.sqlite')
        ..writeAsBytesSync(List<int>.filled(4096, 9));

      await expectLater(
        AppDatabase.open(
          custodian: _FixedKeyCustodian(
            Uint8List.fromList(List<int>.generate(32, (i) => 32 - i)),
          ),
          directoryResolver: () async => directory,
        ),
        throwsA(isA<LocalStoreKeyLoss>()),
      );
      expect(_isPlaintext(file), isFalse);
      expect(file.lengthSync(), 4096);
    });

    test(
        'ADR-011 failure modes: a connection refusal is propagated as its own '
        'type, never flattened to key loss', () async {
      final custodian = _AbsentKeyCustodian(_key);

      await expectLater(
        AppDatabase.open(
          custodian: custodian,
          directoryResolver: () async => directory,
          connectionFactory: (file, key) => NativeDatabase(
            file,
            setup: (_) => throw const LocalStoreCipherUnavailable(),
          ),
        ),
        throwsA(isA<LocalStoreCipherUnavailable>()),
      );
      final file = File('${directory.path}/brightpath.sqlite');
      expect(file.existsSync() && _isPlaintext(file), isFalse);
    });
  });
}
