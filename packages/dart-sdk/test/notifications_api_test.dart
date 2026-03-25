import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for NotificationsApi
void main() {
  final instance = BrightpathApi().getNotificationsApi();

  group(NotificationsApi, () {
    // Send a batch of notifications to multiple users
    //
    //Future notificationControllerCreateBulk(CreateBulkNotificationsDto createBulkNotificationsDto) async
    test('test notificationControllerCreateBulk', () async {
      // TODO
    });

    // Delete a notification
    //
    //Future notificationControllerDeleteNotification(String id) async
    test('test notificationControllerDeleteNotification', () async {
      // TODO
    });

    // Get current user's notification preferences
    //
    //Future notificationControllerGetMyPreferences() async
    test('test notificationControllerGetMyPreferences', () async {
      // TODO
    });

    // List notifications for the current user
    //
    //Future notificationControllerGetNotifications({ num limit, String unreadOnly }) async
    test('test notificationControllerGetNotifications', () async {
      // TODO
    });

    // Get count of unread notifications
    //
    //Future<NotificationControllerGetUnreadCount200Response> notificationControllerGetUnreadCount() async
    test('test notificationControllerGetUnreadCount', () async {
      // TODO
    });

    // Mark all notifications as read for the current user
    //
    //Future notificationControllerMarkAllAsRead() async
    test('test notificationControllerMarkAllAsRead', () async {
      // TODO
    });

    // Mark a single notification as read
    //
    //Future notificationControllerMarkAsRead(String id) async
    test('test notificationControllerMarkAsRead', () async {
      // TODO
    });

    // Fan-out grade release notifications to all students/parents in a class
    //
    // Creates individual notifications for each student and parent in the class when grades are released for an assessment.
    //
    //Future<NotificationControllerNotifyGradeRelease200Response> notificationControllerNotifyGradeRelease(NotifyGradeReleaseDto notifyGradeReleaseDto) async
    test('test notificationControllerNotifyGradeRelease', () async {
      // TODO
    });

    // Update notification preferences (channels and types)
    //
    //Future notificationControllerUpdateMyPreferences(UpdateNotificationPreferencesDto updateNotificationPreferencesDto) async
    test('test notificationControllerUpdateMyPreferences', () async {
      // TODO
    });

  });
}
