/// The phone inbox port (features/feature-09, "Phone notification inbox").
///
/// The adapter for this port must use the generated `brightpath_mobile_api`
/// operations for the list, unread count and mark-read routes. The mobile
/// projection does not carry them yet, so the only implementation in the app
/// is [UnavailableNotificationFeed]. No hand-written HTTP call, local copy or
/// queued mark-read belongs behind it.
library;

/// One of the caller's notifications, with the validated route fields only.
final class InboxNotification {
  const InboxNotification({
    required this.id,
    required this.title,
    required this.message,
    required this.createdAt,
    required this.read,
    this.data = const {},
  });

  final String id;
  final String title;
  final String message;
  final DateTime createdAt;
  final bool read;

  /// `route`, `type`, `category` and `id`, as far as the server served them.
  final Map<String, String> data;

  InboxNotification asRead() => InboxNotification(
        id: id,
        title: title,
        message: message,
        createdAt: createdAt,
        read: true,
        data: data,
      );
}

sealed class NotificationPageResult {
  const NotificationPageResult();
}

/// An authoritative page from the server; [nextCursor] is null on the last one.
final class NotificationPageLoaded extends NotificationPageResult {
  const NotificationPageLoaded(this.items, {this.nextCursor});
  final List<InboxNotification> items;
  final String? nextCursor;
}

/// The server could not be reached.
final class NotificationPageOffline extends NotificationPageResult {
  const NotificationPageOffline();
}

/// The server or the release profile refused this caller.
final class NotificationPageRefused extends NotificationPageResult {
  const NotificationPageRefused();
}

final class NotificationPageFailed extends NotificationPageResult {
  const NotificationPageFailed();
}

enum MarkReadOutcome {
  /// The receipt said `read: true`. The only outcome that shows a row as read.
  read,

  /// The server answered `read: false`.
  notRecorded,
  offline,
  refused,
  failed,
}

abstract interface class NotificationFeed {
  /// False until an adapter can actually reach the backend; then the screen
  /// calls nothing below.
  bool get isAvailable;

  Future<NotificationPageResult> page({required int limit, String? after});

  /// Null when the count is not known. Never zero for a failure.
  Future<int?> unreadCount();

  Future<MarkReadOutcome> markRead(String id);
}

/// Deny-by-default binding: no I/O, every answer is a refusal.
final class UnavailableNotificationFeed implements NotificationFeed {
  const UnavailableNotificationFeed();

  @override
  bool get isAvailable => false;

  @override
  Future<NotificationPageResult> page({
    required int limit,
    String? after,
  }) async =>
      const NotificationPageRefused();

  @override
  Future<int?> unreadCount() async => null;

  @override
  Future<MarkReadOutcome> markRead(String id) async => MarkReadOutcome.refused;
}
