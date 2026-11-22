import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/services.dart'
    show MissingPluginException, PlatformException;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../auth/app_secure_storage.dart';

/// Custody of the one local-store key (ADR-011 decisions 2-4, `INV-SEC-072`).
///
/// The key is 32 random bytes per installation, stored under one versioned entry
/// of the single platform-backed secure adapter, this-device-only and never
/// backed up. Nothing here has a transport: the file imports no HTTP client.

/// ADR-011 decision 2: random 256-bit key, never derived from an identifier.
const localStoreKeyBytes = 32;

/// ADR-011 "Generation" step 2: one fixed, versioned entry name.
const localStoreKeyEntryName = 'bp_local_store_key_v1';

/// Why the local store could not be admitted (ADR-011 decisions 5-6).
///
/// The cases stay distinct on purpose: only [LocalStoreKeyLoss] may ever be
/// answered by purge-and-resync, and no purge runs while ADR-012 O8 is
/// unconfirmed. None of them is a plaintext fallback.
// TODO(ADR-012 O8): retain fail-closed refusal; no purge/resync until confirmed.
sealed class LocalStoreKeyException implements Exception {
  const LocalStoreKeyException(this.reason);

  /// Diagnostic reason. Never contains key material.
  final String reason;

  @override
  String toString() => '$runtimeType($reason)';
}

/// The key could not be read or verified right now. Not key loss: defer the
/// open (ADR-011 open-state matrix, locked row) and never purge.
class LocalStoreKeyUnavailable extends LocalStoreKeyException {
  const LocalStoreKeyUnavailable(super.reason);
}

/// The key is absent while database files exist, or is present but does not
/// open them. ADR-011 decision 6: purge and resync, never guess, never plaintext.
class LocalStoreKeyLoss extends LocalStoreKeyException {
  const LocalStoreKeyLoss(super.reason);
}

/// The linked SQLite build has no SQLCipher (`PRAGMA cipher_version` empty).
/// ADR-011 decision 6 / `INV-SEC-072`: the open fails closed.
class LocalStoreCipherUnavailable extends LocalStoreKeyException {
  const LocalStoreCipherUnavailable()
      : super('PRAGMA cipher_version is empty: SQLCipher is not linked');
}

/// A plaintext SQLite database was found. Its purge is decision 5 of ADR-011,
/// which requires ADR-012 O8 confirmation, so this refuses instead
/// of deleting anything (`INV-SEC-024` verify-before-delete).
class LocalStorePlaintextRefused extends LocalStoreKeyException {
  const LocalStorePlaintextRefused()
      : super('plaintext SQLite database present; purge is not yet authorized');
}

/// Raw entry storage, so the custodian is testable without a platform channel.
abstract interface class LocalStoreSecretStore {
  Future<String?> read(String name);
  Future<void> write(String name, String value);
  Future<void> delete(String name);
}

/// The one platform-backed adapter of CLAUDE.md rule 3: [appSecureStorage],
/// whose iOS accessibility is `first_unlock_this_device` (ADR-011 decision 4).
class AppSecureLocalStoreSecretStore implements LocalStoreSecretStore {
  const AppSecureLocalStoreSecretStore([this.storage = appSecureStorage]);

  final FlutterSecureStorage storage;

  @override
  Future<String?> read(String name) => storage.read(key: name);

  @override
  Future<void> write(String name, String value) =>
      storage.write(key: name, value: value);

  @override
  Future<void> delete(String name) => storage.delete(key: name);
}

/// Key lifecycle over [LocalStoreSecretStore] (ADR-011 "Key lifecycle").
abstract interface class LocalStoreKeyCustodian {
  /// The stored key, or null when the entry is absent. Throws
  /// [LocalStoreKeyUnavailable] when it cannot be read now and
  /// [LocalStoreKeyLoss] when the entry is present but unusable.
  Future<Uint8List?> read();

  /// Generates, writes and reads back a key; no key is returned unverified.
  Future<Uint8List> createVerified();

  Future<void> delete();
}

class SecureLocalStoreKeyCustodian implements LocalStoreKeyCustodian {
  SecureLocalStoreKeyCustodian({LocalStoreSecretStore? store, Random? random})
      : _store = store ?? const AppSecureLocalStoreSecretStore(),
        _random = random ?? Random.secure();

  final LocalStoreSecretStore _store;
  final Random _random;

  @override
  Future<Uint8List?> read() async {
    final String? stored;
    try {
      stored = await _store.read(localStoreKeyEntryName);
    } on PlatformException catch (error) {
      throw LocalStoreKeyUnavailable('keychain read failed: ${error.code}');
    } on MissingPluginException {
      throw const LocalStoreKeyUnavailable('secure storage is not available');
    }
    if (stored == null) return null;
    final key = _decode(stored);
    if (key == null) {
      throw const LocalStoreKeyLoss('key entry is not a base64 32-byte key');
    }
    return key;
  }

  @override
  Future<Uint8List> createVerified() async {
    final key = Uint8List(localStoreKeyBytes);
    for (var i = 0; i < key.length; i++) {
      key[i] = _random.nextInt(256);
    }
    try {
      await _store.write(localStoreKeyEntryName, base64Encode(key));
      final roundTrip = await _store.read(localStoreKeyEntryName);
      final readBack = roundTrip == null ? null : _decode(roundTrip);
      if (readBack == null || !listEquals(readBack, key)) {
        throw const LocalStoreKeyUnavailable('key did not read back intact');
      }
      return key;
    } on LocalStoreKeyException {
      await _deleteQuietly();
      rethrow;
    } on PlatformException catch (error) {
      await _deleteQuietly();
      throw LocalStoreKeyUnavailable('keychain write failed: ${error.code}');
    }
  }

  @override
  Future<void> delete() async {
    try {
      await _store.delete(localStoreKeyEntryName);
    } on PlatformException catch (error) {
      throw LocalStoreKeyUnavailable('keychain delete failed: ${error.code}');
    }
  }

  Future<void> _deleteQuietly() async {
    try {
      await _store.delete(localStoreKeyEntryName);
    } catch (_) {
      // The partial entry is unusable either way; admission is still blocked.
    }
  }
}

Uint8List? _decode(String encoded) {
  try {
    final decoded = base64Decode(encoded);
    return decoded.length == localStoreKeyBytes ? decoded : null;
  } on FormatException {
    return null;
  }
}

/// ADR-011 "Open-state matrix": absent key + absent files generates (first
/// install); absent key + present files is key loss; a present key is used.
Future<Uint8List> resolveLocalStoreKey(
  LocalStoreKeyCustodian custodian, {
  required bool databaseFileExists,
}) async {
  final existing = await custodian.read();
  if (existing != null) return existing;
  if (databaseFileExists) {
    throw const LocalStoreKeyLoss('no key entry while database files exist');
  }
  return custodian.createVerified();
}
