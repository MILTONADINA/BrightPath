import 'dart:async';

import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter/services.dart'
    show MissingPluginException, PlatformException;

/// ADR-012 section 8: why the platform refused to read a secure entry.
///
///   * [locked]: keychain locked before first unlock, keystore temporarily
///     unavailable, or any failure not positively recognised below. The entry
///     is kept and the read is retried later; nothing is deleted.
///   * [invalidated]: the platform reports the entry can never be decrypted
///     again (key permanently invalidated after a screen-lock change or OS
///     update, or corrupt ciphertext). The entry grants nothing and is
///     deleted by its owner.
///
/// Deny-by-default: the ADR does not enumerate platform codes, so only the
/// markers listed here classify as [invalidated]. Everything else, including
/// a failure carrying both a locked and an invalidated marker, is [locked],
/// so an unrecognised failure can never destroy custody.
enum SecureEntryReadFailure { locked, invalidated }

/// flutter_secure_storage_darwin reports every OSStatus under this code with
/// the status as `details`.
const iosSecurityResultCode = 'Unexpected security result code';

/// flutter_secure_storage (Android) reports every Java exception under this
/// code with the stack trace as `details`.
const androidExceptionCode = 'Exception encountered';

/// errSecInteractionNotAllowed: the keychain is locked (before first unlock).
const iosInteractionNotAllowed = -25308;

/// OSStatus values that mean the item can never be read again.
/// errSecDecode (-26275): the stored item cannot be decoded.
const iosInvalidatedStatuses = <int>{-26275};

/// Java exception class names that mean "temporarily unavailable"; they win
/// over [androidInvalidatedMarkers].
const androidLockedMarkers = <String>[
  'UserNotAuthenticatedException',
  'KeyStoreConnectException',
];

/// Java exception class names that mean the entry is permanently unreadable.
const androidInvalidatedMarkers = <String>[
  'KeyPermanentlyInvalidatedException',
  'AEADBadTagException',
  'BadPaddingException',
];

/// Classify a read failure of a secure entry (ADR-012 section 8).
SecureEntryReadFailure classifySecureEntryReadFailure(Object error) {
  if (error is MissingPluginException) return SecureEntryReadFailure.locked;
  if (error is! PlatformException) return SecureEntryReadFailure.locked;
  final details = error.details;
  if (error.code == iosSecurityResultCode && details is int) {
    return iosInvalidatedStatuses.contains(details)
        ? SecureEntryReadFailure.invalidated
        : SecureEntryReadFailure.locked;
  }
  if (error.code == androidExceptionCode && details is String) {
    if (androidLockedMarkers.any(details.contains)) {
      return SecureEntryReadFailure.locked;
    }
    if (androidInvalidatedMarkers.any(details.contains)) {
      return SecureEntryReadFailure.invalidated;
    }
  }
  return SecureEntryReadFailure.locked;
}

/// ADR-012 section 8 diagnostic events. Fixed values only: an event can
/// never carry a key, principal, token or platform message.
enum SecureEntryDiagnostic {
  /// An invalidated session entry was deleted and verified gone.
  sessionEntryInvalidatedDeleted,

  /// An invalidated session entry could not be deleted; retried next launch.
  sessionEntryInvalidatedDeleteFailed,
}

final StreamController<SecureEntryDiagnostic> _diagnostics =
    StreamController<SecureEntryDiagnostic>.broadcast(sync: true);

/// Identifier-free diagnostic stream for secure-entry failures.
Stream<SecureEntryDiagnostic> get secureEntryDiagnostics =>
    _diagnostics.stream;

/// Emit [event] to [secureEntryDiagnostics] and the debug log.
void emitSecureEntryDiagnostic(SecureEntryDiagnostic event) {
  debugPrint('[Custody] ${event.name}');
  _diagnostics.add(event);
}
