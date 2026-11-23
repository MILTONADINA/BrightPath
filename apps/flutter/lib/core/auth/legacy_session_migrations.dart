import 'package:shared_preferences/shared_preferences.dart';

import 'refresh_only_session.dart';
import 'secure_supabase_local_storage.dart';

// ADR-012 3 "Legacy data": the plaintext SharedPreferences session and the
// pre-R95 storage policy are migrated with read-back verification and then
// deleted; failure blocks admission (INV-SEC-024). Both migrations write only
// through the one [NativeSessionEntryWriter], so the entry keeps a single
// custody path.

/// Migrate the session entry a pre-R95 release wrote under the `unlocked`
/// Keychain accessibility, then delete that copy.
///
/// `kSecAttrAccessible` participates in flutter_secure_storage's item query
/// (app_secure_storage.dart), so the current-policy read and delete cannot see
/// or remove the pre-R95 item: without this step an upgrade leaves the old
/// full session — refresh token and a reusable access token — in the Keychain,
/// invisible to logout. A store that ignores accessibility (Android) returns
/// the same single entry for both reads; then there is no second copy and
/// nothing is rewritten or deleted.
///
/// Throws [StateError] when the adopted write or the legacy delete cannot be
/// verified, so admission is refused and the next launch retries.
Future<void> migrateLegacyPolicyEntry(NativeSessionEntryWriter writer) async {
  final legacy = await writer.readLegacyPolicy();
  if (legacy == null) return;
  final current = await writer.read();
  if (current == legacy) return;
  if (current == null) {
    await writer.writeVerified(toRefreshOnlyRepresentation(legacy));
  }
  await writer.deleteLegacyPolicy();
}

/// Move a legacy plaintext session out of shared_preferences into the adapter
/// and scrub the plaintext copy. A failed transfer leaves its source intact so
/// the explicit startup retry can recover; a plaintext copy that cannot be
/// removed blocks admission.
Future<void> migrateLegacyPlaintextSession({
  required SharedPreferences preferences,
  required String persistSessionKey,
  required NativeSessionEntryWriter writer,
}) async {
  final legacy = preferences.getString(persistSessionKey);
  if (legacy == null) return;
  if (await writer.read() == null) {
    try {
      await writer.writeVerified(toRefreshOnlyRepresentation(legacy));
    } on StateError {
      throw StateError('Secure session migration could not be verified');
    }
  }
  if (!await preferences.remove(persistSessionKey)) {
    throw StateError('Legacy session cleanup failed');
  }
  await preferences.reload();
  if (preferences.containsKey(persistSessionKey)) {
    throw StateError('Legacy session cleanup could not be verified');
  }
}
