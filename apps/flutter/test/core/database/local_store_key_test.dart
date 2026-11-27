// INV-VERIFY-024-TOPOLOGY: Verifies the local store key custodian import wiring has no transport, logging or preferences dependency.
// ADR-011 decisions 2-4 and "Key lifecycle", plus `INV-SEC-072`. Host tests
// prove the key lifecycle and the fail-closed refusal decisions; SQLCipher
// custody on a device is separate evidence and is not claimed here.

import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/database/local_store_key.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_test/flutter_test.dart';

class _MemoryStore implements LocalStoreSecretStore {
  final Map<String, String> entries = {};
  bool failRead = false;
  bool failWrite = false;
  bool corruptWrite = false;
  int writes = 0;

  @override
  Future<String?> read(String name) async {
    if (failRead) throw PlatformException(code: 'errSecInteractionNotAllowed');
    return entries[name];
  }

  @override
  Future<void> write(String name, String value) async {
    writes++;
    if (failWrite) throw PlatformException(code: 'write_failed');
    entries[name] = corruptWrite ? base64Encode([0, 0, 0]) : value;
  }

  @override
  Future<void> delete(String name) async {
    entries.remove(name);
  }
}

class _SequenceRandom implements Random {
  _SequenceRandom(this.values);

  final List<int> values;
  int index = 0;

  @override
  int nextInt(int max) => values[index++ % values.length];

  @override
  bool nextBool() => false;

  @override
  double nextDouble() => 0;
}

void main() {
  group('ADR-011 "Key lifecycle"', () {
    test('ADR-011 decision 2: 32 random bytes per installation, not derived',
        () async {
      final first = _MemoryStore();
      final second = _MemoryStore();

      final a = await SecureLocalStoreKeyCustodian(store: first).createVerified();
      final b =
          await SecureLocalStoreKeyCustodian(store: second).createVerified();

      expect(a.length, localStoreKeyBytes);
      expect(b.length, localStoreKeyBytes);
      expect(a, isNot(equals(b)));
      expect(a, isNot(equals(Uint8List(localStoreKeyBytes))));
    });

    test('ADR-011 decision 2: the bytes come from the secure random source',
        () async {
      final store = _MemoryStore();
      final custodian = SecureLocalStoreKeyCustodian(
        store: store,
        random: _SequenceRandom([1, 2, 3]),
      );

      final key = await custodian.createVerified();

      expect(key, Uint8List.fromList(List.generate(32, (i) => (i % 3) + 1)));
      expect(key.sublist(0, 4), [1, 2, 3, 1]);
    });

    test(
        'ADR-011 Generation step 2: exactly one versioned entry holds the key '
        'and it reads back', () async {
      final store = _MemoryStore();
      final custodian = SecureLocalStoreKeyCustodian(store: store);

      final created = await custodian.createVerified();
      final read = await custodian.read();

      expect(store.entries.keys, [localStoreKeyEntryName]);
      expect(localStoreKeyEntryName, 'bp_local_store_key_v1');
      expect(base64Decode(store.entries[localStoreKeyEntryName]!), created);
      expect(read, created);
      expect(store.writes, 1);
    });

    test(
        'ADR-011 Generation step 3: a key that does not read back blocks '
        'admission and leaves no entry', () async {
      final store = _MemoryStore()..corruptWrite = true;
      final custodian = SecureLocalStoreKeyCustodian(store: store);

      await expectLater(
        custodian.createVerified(),
        throwsA(isA<LocalStoreKeyUnavailable>()),
      );
      expect(store.entries, isEmpty);
    });

    test(
        'ADR-011 Generation step 3: a failed write blocks admission without '
        'touching the database', () async {
      final store = _MemoryStore()..failWrite = true;

      await expectLater(
        SecureLocalStoreKeyCustodian(store: store).createVerified(),
        throwsA(isA<LocalStoreKeyUnavailable>()),
      );
      expect(store.entries, isEmpty);
    });

    test(
        'ADR-011 open-state matrix (locked row): an unreadable key entry is '
        '"defer", never key loss', () async {
      final store = _MemoryStore()..failRead = true;

      await expectLater(
        SecureLocalStoreKeyCustodian(store: store).read(),
        throwsA(isA<LocalStoreKeyUnavailable>()),
      );
      expect(store.entries, isEmpty);
    });

    test(
        'ADR-011 open-state matrix: a present but unusable entry is key loss',
        () async {
      final store = _MemoryStore()..entries[localStoreKeyEntryName] = 'A!B';
      await expectLater(
        SecureLocalStoreKeyCustodian(store: store).read(),
        throwsA(isA<LocalStoreKeyLoss>()),
      );

      store.entries[localStoreKeyEntryName] = base64Encode([1, 2, 3]);
      await expectLater(
        SecureLocalStoreKeyCustodian(store: store).read(),
        throwsA(isA<LocalStoreKeyLoss>()),
      );
    });

    test('ADR-011 "Erasure": deleting the entry makes the key absent', () async {
      final store = _MemoryStore();
      final custodian = SecureLocalStoreKeyCustodian(store: store);
      await custodian.createVerified();

      await custodian.delete();

      expect(store.entries, isEmpty);
      expect(await custodian.read(), isNull);
    });
  });

  group('ADR-011 "Open-state matrix" — resolveLocalStoreKey', () {
    test('ADR-011: an existing key is reused and never regenerated', () async {
      final store = _MemoryStore();
      final custodian = SecureLocalStoreKeyCustodian(store: store);
      final created = await custodian.createVerified();

      final resolved =
          await resolveLocalStoreKey(custodian, databaseFileExists: true);

      expect(resolved, created);
      expect(store.writes, 1);
    });

    test('ADR-011: absent key with no files creates exactly one key', () async {
      final store = _MemoryStore();
      final custodian = SecureLocalStoreKeyCustodian(store: store);

      final key = await resolveLocalStoreKey(custodian, databaseFileExists: false);

      expect(key.length, localStoreKeyBytes);
      expect(store.writes, 1);
    });

    test(
        'ADR-011 decision 6: absent key with files is key loss and writes '
        'nothing', () async {
      final store = _MemoryStore();

      await expectLater(
        resolveLocalStoreKey(
          SecureLocalStoreKeyCustodian(store: store),
          databaseFileExists: true,
        ),
        throwsA(isA<LocalStoreKeyLoss>()),
      );
      expect(store.writes, 0);
      expect(store.entries, isEmpty);
    });
  });

  group('ADR-011 decisions 3-4 / INV-SEC-072 — custody placement', () {
    test(
        'ADR-011 decision 4: the production adapter is the app secure storage '
        'with its this-device-only iOS class', () {
      const adapter = AppSecureLocalStoreSecretStore();

      expect(adapter.storage.iOptions.toMap(), appSecureStorage.iOptions.toMap());
      expect(
        adapter.storage.iOptions.toMap()['accessibility'],
        'first_unlock_this_device',
      );
    });

    test(
        'INV-SEC-072: the custodian has no transport and no logging path '
        '(source scan)', () {
      final source =
          File('lib/core/database/local_store_key.dart').readAsStringSync();

      for (final forbidden in [
        'dio',
        'HttpClient',
        'api_client',
        'package:http',
        'print(',
        'debugPrint(',
        'Sentry',
        'shared_preferences',
        'dart:io',
      ]) {
        expect(source.contains(forbidden), isFalse, reason: forbidden);
      }
      expect(source, contains('Random.secure()'));
      expect(source, contains('appSecureStorage'));
      // Closed dependency set: an allowlist of import directives, so a new
      // transport or logging package cannot arrive under an unlisted name.
      expect(source, contains("import '../auth/app_secure_storage.dart';"));
      final imports = RegExp(r"^import '([^']+)'", multiLine: true)
          .allMatches(source)
          .map((m) => m.group(1))
          .toList();
      expect(imports, [
        'dart:convert',
        'dart:math',
        'dart:typed_data',
        'package:flutter/foundation.dart',
        'package:flutter/services.dart',
        'package:flutter_secure_storage/flutter_secure_storage.dart',
        '../auth/app_secure_storage.dart',
      ]);
    });
  });
}
