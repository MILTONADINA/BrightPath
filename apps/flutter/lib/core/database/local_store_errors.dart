part of 'local_store_key.dart';

/// Why the local store could not be admitted (ADR-011 decisions 5-6).
///
/// The cases stay distinct on purpose: only [LocalStoreKeyLoss] may ever be
/// answered by purge-and-resync, a transient failure never authorizes one, and
/// no purge runs while ADR-012 O8 is unconfirmed. None of them is a plaintext
/// fallback.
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

/// The store did not open for a reason that is not the key: another connection
/// holds the file, the disk is full or an I/O call failed (ADR-011 "Failure
/// modes"). Defer the open and retry; this is never key loss and never
/// authorizes a purge (`INV-SEC-072`).
class LocalStoreOpenDeferred extends LocalStoreKeyException {
  const LocalStoreOpenDeferred(super.reason);
}
