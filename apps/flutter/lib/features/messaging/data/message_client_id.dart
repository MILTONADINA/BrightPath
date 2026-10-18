import 'package:uuid/uuid.dart';

const _messageUuid = Uuid();

/// Mints the backend idempotency key for one logical message send.
///
/// Millisecond timestamps collide across devices signed into the same account.
/// The backend intentionally deduplicates `(conversation, sender, client id)`,
/// so such a collision discards the later message as if it were a retry.
String newMessageClientId() => _messageUuid.v4();
