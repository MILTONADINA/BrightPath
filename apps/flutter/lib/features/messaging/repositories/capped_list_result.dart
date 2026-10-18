/// Server-side cap on `GET /messages/conversations`.
///
/// `MessagesReadService.listConversations` ends in `take: 100`, returns a bare
/// `ConversationResponseDto[]` with no `meta.total` and no `meta.hasMore`, and
/// the route accepts no `page`, `limit` or cursor parameter — so nothing on the
/// wire distinguishes "these are all your conversations" from "these are the
/// hundred most recent". Keep this in step with the backend `take`.
const conversationListServerCap = 100;

/// Server-side cap on `GET /conversations/available-teachers`
/// (`ConversationsParentTeacherService.availableTeachers`, `take: 1000`).
const availableRecipientsServerCap = 1000;

/// A list read from an endpoint that caps its result server-side and publishes
/// no completeness metadata.
///
/// INV-TRUTH-004: a cap MUST NOT be read as totality, and completeness MUST be
/// explicit. Where the endpoint cannot express it, the client states what it
/// actually knows — [mayBeTruncated] is true exactly when the response filled
/// the server's cap, so a caller can render "showing the first N" instead of
/// presenting a prefix as the whole set.
class CappedListResult<T> {
  final List<T> items;
  final bool mayBeTruncated;

  const CappedListResult({required this.items, required this.mayBeTruncated});

  /// Builds a result for a response of [items] against a server [cap].
  factory CappedListResult.againstCap(List<T> items, int cap) =>
      CappedListResult(items: items, mayBeTruncated: items.length >= cap);
}
