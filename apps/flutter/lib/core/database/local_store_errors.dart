part of 'local_store_key.dart';

/// Why the local store could not be admitted (ADR-011 decisions 5-6).
///
/// The cases stay distinct on purpose: only [LocalStoreKeyLoss] may ever be
/// answered by purge-and-resync, a transient failure never authorizes one, and
/// the plaintext purge of ADR-011 decision 5 runs before a key is resolved.
/// None of them is a plaintext fallback.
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
/// open them. ADR-011 decision 6: purge and resync, never guess, never
/// plaintext. Low-level/background opens refuse; foreground startup delegates
/// to LocalStoreRecovery, which journals an indeterminate notice before purge
/// and requires acknowledgement before queues or business screens start.
class LocalStoreKeyLoss extends LocalStoreKeyException {
  const LocalStoreKeyLoss(super.reason);
}

/// The linked SQLite build has no SQLCipher (`PRAGMA cipher_version` empty).
/// ADR-011 decision 6 / `INV-SEC-072`: the open fails closed.
class LocalStoreCipherUnavailable extends LocalStoreKeyException {
  const LocalStoreCipherUnavailable()
      : super('PRAGMA cipher_version is empty: SQLCipher is not linked');
}

/// The store did not open for a reason that is not the key: another connection
/// holds the file, the disk is full or an I/O call failed (ADR-011 "Failure
/// modes"). Defer the open and retry; this is never key loss and never
/// authorizes a purge (`INV-SEC-072`).
class LocalStoreOpenDeferred extends LocalStoreKeyException {
  const LocalStoreOpenDeferred(super.reason);
}

/// Recovery has a durable indeterminate notice but cannot finish right now.
/// Startup renders safe copy, never the underlying platform error.
class LocalStoreRecoveryInterrupted implements Exception {
  const LocalStoreRecoveryInterrupted();
}
