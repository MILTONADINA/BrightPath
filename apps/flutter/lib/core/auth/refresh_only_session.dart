import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'app_secure_storage.dart';
import 'native_session_generation.dart';
import 'secure_supabase_local_storage.dart';
import 'supabase_build_config.dart';

// FR-022 / FR-023 (BP-NATIVE-PROVIDER-CUSTODY-001): the refresh-only at-rest
// representation held by the single platform-backed secure adapter.
//
// The provider SDK hands the adapter a full JSON session, including a reusable
// access token. The adapter persists it only after this codec swaps that token
// for [refreshOnlyAccessPlaceholder] — an unsigned (`alg: none`), already
// expired (`exp: 0`) structural JWT that no verifier accepts. The SDK parses
// the placeholder, sees an expired session and refreshes through the refresh
// token before any authenticated use. The access token itself lives only in
// memory. Whether this representation is the accepted one is a pending ADR;
// native activation stays disabled until then (native_custody_activation.dart).

/// Retired duplicate application token keys (FR-022: no second token store).
const legacyAccessTokenKey = 'access_token';
const legacyRefreshTokenKey = 'refresh_token';
const retiredCredentialKeys = [legacyAccessTokenKey, legacyRefreshTokenKey];

/// Unsigned, expired structural JWT. Never a credential; never sent.
const refreshOnlyAccessPlaceholder =
    'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJleHAiOjB9.';

/// The single adapter key. Matches supabase_flutter's default
/// (`sb-<project-ref>-auth-token`) so bootstrap and every isolate agree.
String nativeSessionPersistKey([String url = supabaseBuildUrl]) =>
    'sb-${Uri.parse(url).host.split('.').first}-auth-token';

/// True for the placeholder, empty or absent tokens: none may be presented.
bool isUnusableAccessToken(String? token) =>
    token == null || token.isEmpty || token == refreshOnlyAccessPlaceholder;

Map<String, dynamic>? _decodeObject(String? persisted) {
  if (persisted == null || persisted.isEmpty) return null;
  try {
    final decoded = json.decode(persisted);
    return decoded is Map<String, dynamic> ? decoded : null;
  } on FormatException {
    return null;
  }
}

/// Strip every reusable bearer field from a decoded session map.
Map<String, dynamic> refreshOnlyMap(Map<String, dynamic> session) => {
  ...session,
  if (session.containsKey('access_token'))
    'access_token': refreshOnlyAccessPlaceholder,
  'expires_at': 0,
  'expires_in': 0,
  'provider_token': null,
  'provider_refresh_token': null,
};

/// The representation the adapter may persist. A value with no reusable token
/// (including a non-object value, which is not an SDK session format and is
/// left for the SDK to reject) is passed through byte-for-byte.
String toRefreshOnlyRepresentation(String persisted) {
  if (!carriesReusableAccessToken(persisted)) return persisted;
  return jsonEncode(refreshOnlyMap(_decodeObject(persisted)!));
}

/// The decoded at-rest representation, if it is a JSON object. Read-only: the
/// refresh-only form carries no reusable access token (ADR-012 3).
Map<String, dynamic>? persistedSessionMap(String? persisted) =>
    _decodeObject(persisted);

/// The refresh credential inside the adapter's representation, if any.
String? persistedRefreshToken(String? persisted) {
  final token = _decodeObject(persisted)?['refresh_token'];
  return token is String && token.isNotEmpty ? token : null;
}

/// The session generation currently stored with the custody entry, or null
/// when the entry is absent, written before generations existed, or
/// unreadable. The entry is the only generation authority (ADR-012 2/6): an
/// enqueue records this value and a drain compares the current one with it.
Future<String?> persistedSessionGeneration([
  FlutterSecureStorage storage = appSecureStorage,
]) async {
  try {
    final persisted = await storage.read(key: nativeSessionPersistKey());
    return sessionGeneration(persisted);
  } catch (_) {
    // A locked, unavailable or unreadable keychain proves no generation: no
    // exception class is trustworthy here. The intent is queued without one,
    // and the drain quarantines it rather than dispatching work it cannot
    // attribute to the current session.
    return null;
  }
}

/// True when a persisted value still carries a reusable access/provider token.
bool carriesReusableAccessToken(String? persisted) {
  final session = _decodeObject(persisted);
  if (session == null) return false;
  final access = session['access_token'];
  return (access is String && !isUnusableAccessToken(access)) ||
      session['provider_token'] != null ||
      session['provider_refresh_token'] != null;
}

/// Merge a raw token-endpoint response over the previous representation (the
/// response may omit `user`) and return the refresh-only form to persist.
String mergeRefreshedSession(String? previous, Map<String, dynamic> response) =>
    jsonEncode(refreshOnlyMap({...?_decodeObject(previous), ...response}));

/// One-time FR-022 migration, idempotent and safe in any isolate:
///   1. delete the retired duplicate `access_token` / `refresh_token` keys
///      (under the current and the pre-R95 Keychain accessibility policy);
///   2. rewrite a persisted session that still carries a reusable access token
///      into the refresh-only representation.
/// Throws [StateError] when the primary deletion cannot be verified, so the
/// caller can refuse to admit Auth and retry rather than keep a duplicate.
Future<void> migrateToSingleCustody(
  FlutterSecureStorage storage,
  String persistSessionKey,
) async {
  for (final key in retiredCredentialKeys) {
    await storage.delete(key: key);
    try {
      await storage.delete(key: key, iOptions: legacyWhenUnlockedIOSOptions);
    } catch (_) {
      // A locked device cannot open pre-R95 items; the next run retries.
    }
    if (await storage.read(key: key) != null) {
      throw StateError('Retired credential key could not be removed');
    }
  }
  await migrateRefreshOnlySession(storage, persistSessionKey);
}
