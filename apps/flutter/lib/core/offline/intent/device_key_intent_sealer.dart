import 'dart:convert';
import 'dart:typed_data';

import 'package:pointycastle/export.dart';

import '../../../features/security/conduct_draft_cipher.dart';
import '../../database/local_store_key.dart';
import 'intent_partition.dart';
import 'intent_sealer.dart';

const _sealVersion = 'bp-intent-seal-v1';
const _sealPrefix = 'v1.';

/// Per-partition AES-256-GCM sealing on top of SQLCipher (feature 57 FR-007,
/// FR-010; PROVISIONAL answer to ADR-011 "Unresolved" 2).
///
/// The sealing key is derived with HKDF-SHA256 from the ADR-011 local-store
/// key, one per (principal, tenant, school), so no second secure-storage entry
/// exists and erasing that key erases these too. The partition is also the
/// associated data. This class only reads the custodian: a missing or
/// unreadable key refuses, and no key is ever created here.
///
/// Bound to a database open ([sealerForOpen]), the store key is read once for
/// that open (ADR-011 "Use") and only the HKDF extract output is kept, which
/// derives sealing keys but does not open the database.
final class DeviceKeyIntentSealer implements IntentPayloadSealer {
  const DeviceKeyIntentSealer({LocalStoreKeyCustodian? custodian})
      : _custodian = custodian,
        _open = null;

  const DeviceKeyIntentSealer._(this._custodian, this._open);

  final LocalStoreKeyCustodian? _custodian;
  final _OpenKey? _open;

  /// Shared by every sealer over one open database, and collected with it.
  static final _opens = Expando<_OpenKey>();

  @override
  Future<String> seal(
    IntentPartition partition,
    String canonicalRequest,
  ) async {
    final context = _context(partition);
    final sealed = ConductDraftCipher().seal(
      key: await _partitionKey(context),
      aad: context,
      plaintext: canonicalRequest,
    );
    return '$_sealPrefix${base64Encode(sealed)}';
  }

  @override
  Future<String> open(IntentPartition partition, String sealedRequest) async {
    if (!sealedRequest.startsWith(_sealPrefix)) {
      throw const IntentSealFailure('unknown seal format');
    }
    final Uint8List sealed;
    try {
      sealed = base64Decode(sealedRequest.substring(_sealPrefix.length));
    } on FormatException {
      throw const IntentSealFailure('unreadable seal');
    }
    final context = _context(partition);
    final opened = ConductDraftCipher().open(
      key: await _partitionKey(context),
      aad: context,
      sealed: sealed,
    );
    if (opened == null) {
      throw const IntentSealFailure('seal does not authenticate');
    }
    return opened;
  }

  /// Unambiguous for any id text, unlike a joined string.
  String _context(IntentPartition p) =>
      jsonEncode([_sealVersion, p.principalId, p.tenantId, p.schoolId]);

  Future<Uint8List> _partitionKey(String context) async {
    final prk = await _extractedKey();
    final derived = Uint8List(ConductDraftCipher.keyBytes);
    HKDFKeyDerivator(SHA256Digest())
      ..init(
        HkdfParameters(
          prk,
          derived.length,
          null,
          Uint8List.fromList(utf8.encode(context)),
          true,
        ),
      )
      ..deriveKey(null, 0, derived, 0);
    return derived;
  }

  Future<Uint8List> _extractedKey() async {
    final open = _open;
    if (open == null) return _readAndExtract();
    final pending = open.extracted ??= _readAndExtract();
    try {
      return await pending;
    } on Object {
      // A refused read is retried by the next call.
      if (identical(open.extracted, pending)) open.extracted = null;
      rethrow;
    }
  }

  Future<Uint8List> _readAndExtract() async {
    final Uint8List? storeKey;
    try {
      storeKey = await (_custodian ?? SecureLocalStoreKeyCustodian()).read();
    } on LocalStoreKeyException {
      throw const IntentSealFailure('local store key unavailable');
    }
    if (storeKey == null) {
      throw const IntentSealFailure('no local store key');
    }
    return HKDFKeyDerivator(SHA256Digest()).extract(null, storeKey).key;
  }
}

final class _OpenKey {
  Future<Uint8List>? extracted;
}

/// [sealer] bound to the open [database]; other sealers are returned as they
/// are.
IntentPayloadSealer sealerForOpen(
  IntentPayloadSealer sealer,
  Object database,
) =>
    sealer is DeviceKeyIntentSealer
        ? DeviceKeyIntentSealer._(
            sealer._custodian,
            DeviceKeyIntentSealer._opens[database] ??= _OpenKey(),
          )
        : sealer;
