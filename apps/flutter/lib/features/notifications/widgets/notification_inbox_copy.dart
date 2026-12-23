/// English copy for the phone inbox. No string contains a record's data except
/// the action label, which names the row it acts on.
abstract final class NotificationInboxCopy {
  static const title = 'Notifications';
  static const refresh = 'Refresh notifications';
  static const loading = 'Loading notifications';
  static const unavailable = 'Notifications are not available';
  static const unavailableDetail =
      'This phone cannot load notifications yet. Nothing was requested.';
  static const empty = 'No notifications';
  static const offline = 'Connect to load notifications';
  static const refused = 'Notifications are not open to this account';
  static const failed = 'Could not load notifications';
  static const retry = 'Retry';
  static const loadMore = 'Load more';
  static const moreOffline = 'Connect to load more';
  static const moreFailed = 'Could not load more notifications';
  static const read = 'Read';
  static const unread = 'Unread';
  static const markRead = 'Mark as read';
  static const marking = 'Marking as read';
  static const markFailed = 'Could not mark as read';
  static const markOffline = 'Connect to mark as read. Nothing was saved.';
  static const opens = 'Opens the related screen';

  static String unreadCount(int count) => '$count unread';
  static String markReadLabel(String title) => 'Mark "$title" as read';
}
