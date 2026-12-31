import '../../../core/notifications/notification_router.dart';
import 'notification_feed.dart';

final _path = RegExp(r'^(/[A-Za-z0-9_-]+)+$');
final _entityId = RegExp(r'^[A-Za-z0-9_-]{1,64}$');

/// Where a row leads, or null when it is not navigable.
///
/// [NotificationRouter] decides the destination. A payload carrying a
/// malformed path or entity id is refused whole first, so a bad field cannot
/// be built into a path or silently replaced by a different destination.
String? destinationFor(InboxNotification notification) {
  final route = notification.data['route'];
  final id = notification.data['id'];
  if (route != null && !_path.hasMatch(route)) return null;
  if (id != null && !_entityId.hasMatch(id)) return null;
  return NotificationRouter.resolve(notification.data);
}
