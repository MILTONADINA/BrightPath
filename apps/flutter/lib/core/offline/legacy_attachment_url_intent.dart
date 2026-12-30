/// Feature 09 FR-025: a URL is never attachment identity. A message intent
/// queued before the file lifecycle carried `attachmentUrl`; the server refuses
/// it. Such an intent is quarantined under its owner (retained, never sent,
/// never dropped) instead of burning retries against a refusal.
class LegacyAttachmentUrlIntent implements Exception {
  const LegacyAttachmentUrlIntent();

  @override
  String toString() =>
      'Queued message carries a legacy attachment URL; it is not sent.';
}
