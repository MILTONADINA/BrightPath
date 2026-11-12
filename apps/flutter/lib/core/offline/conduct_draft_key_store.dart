import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../auth/app_secure_storage.dart';

/// Custody of the per-partition conduct draft keys (FR-018).
///
/// Keys never sit beside the ciphertext: the SQLite file holds sealed bytes
/// only, keys live in platform secure storage (iOS Keychain
/// first_unlock_this_device, Android Keystore-backed storage). A lost key -
/// reinstall, keystore reset, restore to new hardware - leaves the drafts
/// listed as unreadable; nothing is recovered or invented.
abstract interface class ConductDraftKeyStore {
  Future<Uint8List?> read(String partitionKey);
  Future<void> write(String partitionKey, Uint8List key);
  Future<void> delete(String partitionKey);

  /// Every partition key that currently has a stored key.
  Future<Set<String>> partitionKeys();
}

/// AES-256 key length the conduct draft cipher requires.
const conductDraftKeyBytes = 32;

/// The principal segment of a `tenant/school/principal` partition key.
String conductPartitionPrincipal(String partitionKey) =>
    partitionKey.split('/').last;

class SecureConductDraftKeyStore implements ConductDraftKeyStore {
  const SecureConductDraftKeyStore([this._storage = appSecureStorage]);

  static const prefix = 'bp_conduct_draft_key_v1:';

  final FlutterSecureStorage _storage;

  @override
  Future<Uint8List?> read(String partitionKey) async {
    final stored = await _storage.read(key: '$prefix$partitionKey');
    if (stored == null) return null;
    try {
      final key = base64Decode(stored);
      return key.length == conductDraftKeyBytes ? key : null;
    } on FormatException {
      return null;
    }
  }

  @override
  Future<void> write(String partitionKey, Uint8List key) => _storage.write(
        key: '$prefix$partitionKey',
        value: base64Encode(key),
      );

  @override
  Future<void> delete(String partitionKey) =>
      _storage.delete(key: '$prefix$partitionKey');

  @override
  Future<Set<String>> partitionKeys() async {
    final all = await _storage.readAll();
    return {
      for (final name in all.keys)
        if (name.startsWith(prefix)) name.substring(prefix.length),
    };
  }
}

final conductDraftKeyStoreProvider = Provider<ConductDraftKeyStore>(
  (ref) => const SecureConductDraftKeyStore(),
);
