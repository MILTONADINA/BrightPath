import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for CommunicationApi
void main() {
  final instance = BrightpathApi().getCommunicationApi();

  group(CommunicationApi, () {
    // Create a new announcement
    //
    //Future communicationControllerCreateAnnouncement(CommCreateAnnouncementDto commCreateAnnouncementDto) async
    test('test communicationControllerCreateAnnouncement', () async {
      // TODO
    });

    // Delete an announcement
    //
    //Future communicationControllerDeleteAnnouncement(String id) async
    test('test communicationControllerDeleteAnnouncement', () async {
      // TODO
    });

    // Delete a message
    //
    //Future communicationControllerDeleteMessage(String id) async
    test('test communicationControllerDeleteMessage', () async {
      // TODO
    });

    // Get a single announcement by ID
    //
    //Future communicationControllerGetAnnouncement(String id) async
    test('test communicationControllerGetAnnouncement', () async {
      // TODO
    });

    // List announcements with optional filters
    //
    //Future communicationControllerGetAnnouncements({ String type, String targetAudience, String classId, num limit }) async
    test('test communicationControllerGetAnnouncements', () async {
      // TODO
    });

    // List sent broadcasts
    //
    //Future communicationControllerGetBroadcasts() async
    test('test communicationControllerGetBroadcasts', () async {
      // TODO
    });

    // Get a single message by ID
    //
    //Future communicationControllerGetMessage(String id) async
    test('test communicationControllerGetMessage', () async {
      // TODO
    });

    // List messages for the current user with optional filters
    //
    //Future communicationControllerGetMessages({ String type, String status, num limit, num offset }) async
    test('test communicationControllerGetMessages', () async {
      // TODO
    });

    // Get notifications for the current user
    //
    //Future communicationControllerGetNotifications() async
    test('test communicationControllerGetNotifications', () async {
      // TODO
    });

    // Mark notifications as read
    //
    //Future communicationControllerMarkNotificationsRead(MarkNotificationsReadDto markNotificationsReadDto) async
    test('test communicationControllerMarkNotificationsRead', () async {
      // TODO
    });

    // Send a broadcast message to a group (all parents, all teachers, etc.)
    //
    //Future communicationControllerSendBroadcast(CommCreateBroadcastDto commCreateBroadcastDto) async
    test('test communicationControllerSendBroadcast', () async {
      // TODO
    });

    // Send a direct message to another user
    //
    //Future communicationControllerSendMessage(CommCreateMessageDto commCreateMessageDto) async
    test('test communicationControllerSendMessage', () async {
      // TODO
    });

    // Update an announcement
    //
    //Future communicationControllerUpdateAnnouncement(String id, CommUpdateAnnouncementDto commUpdateAnnouncementDto) async
    test('test communicationControllerUpdateAnnouncement', () async {
      // TODO
    });

    // Update a message (subject or body)
    //
    //Future communicationControllerUpdateMessage(String id, CommUpdateMessageDto commUpdateMessageDto) async
    test('test communicationControllerUpdateMessage', () async {
      // TODO
    });

  });
}
