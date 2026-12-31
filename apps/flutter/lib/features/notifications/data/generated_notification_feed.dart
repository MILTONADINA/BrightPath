import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';
import 'package:uuid/uuid.dart';

import '../../../core/security/transport_trust.dart';
import '../../../core/security/transport_trust_interceptor.dart';
import '../domain/notification_feed.dart';

/// The inbox port over the generated mobile operations (feature 09 NI-5).
///
/// It holds nothing: no copy of a page and no queued mark. Every failure comes
/// back as a typed outcome, so none can be read as an empty inbox or as read.
class GeneratedNotificationFeed implements NotificationFeed {
  GeneratedNotificationFeed(Dio dio)
      : _api = NotificationsApi(dio, standardSerializers);

  final NotificationsApi _api;

  @override
  bool get isAvailable => true;

  @override
  Future<NotificationPageResult> page({
    required int limit,
    String? after,
  }) async {
    try {
      final response = await _api.notificationControllerGetNotifications(
        limit: limit,
        after: after,
      );
      final body = response.data;
      if (body == null) return const NotificationPageFailed();
      return NotificationPageLoaded(
        body.data.data.map(_item).toList(),
        nextCursor: body.data.meta.nextCursor,
      );
    } on DioException catch (error) {
      return switch (_classify(error)) {
        _Failure.offline => const NotificationPageOffline(),
        _Failure.refused ||
        _Failure.unauthenticated =>
          const NotificationPageRefused(),
        _Failure.failed => const NotificationPageFailed(),
      };
    }
  }

  @override
  Future<int?> unreadCount() async {
    try {
      final response = await _api.notificationControllerGetUnreadCount();
      return response.data?.data.count.toInt();
    } on DioException {
      // Not known. The screen then shows no number.
      return null;
    }
  }

  @override
  Future<MarkReadOutcome> markRead(String id) async {
    try {
      final response = await _api.notificationControllerMarkAsRead(
        id: id,
        headers: {'Idempotency-Key': const Uuid().v4()},
      );
      return response.data?.read == true
          ? MarkReadOutcome.read
          : MarkReadOutcome.notRecorded;
    } on DioException catch (error) {
      return switch (_classify(error)) {
        _Failure.offline => MarkReadOutcome.offline,
        _Failure.refused => MarkReadOutcome.refused,
        // The transport does not resend a POST after refreshing the session,
        // so this is one failed mark, not a lost inbox.
        _Failure.unauthenticated || _Failure.failed => MarkReadOutcome.failed,
      };
    }
  }

  static InboxNotification _item(NotificationInboxItemDto dto) =>
      InboxNotification(
        id: dto.id,
        title: dto.title,
        message: dto.message,
        createdAt: dto.createdAt,
        read: dto.read,
        data: {
          if (dto.data.route case final route?) 'route': route,
          if (dto.data.type case final type?) 'type': type,
          if (dto.data.category case final category?) 'category': category,
          if (dto.data.id case final id?) 'id': id,
        },
      );

  static _Failure _classify(DioException error) {
    // The app's transport classifier: unavailable means nothing reached the
    // server. After a send the request may have arrived.
    if (transportTrustOf(error).outcome == TransportOutcome.unavailable) {
      return _Failure.offline;
    }
    final status = error.response?.statusCode;
    if (status == 401) return _Failure.unauthenticated;
    if (status == 402 || status == 403 || status == 404) {
      return _Failure.refused;
    }
    if (status == 503 && _releaseCodes.contains(_code(error.response?.data))) {
      return _Failure.refused;
    }
    return _Failure.failed;
  }

  /// The answers of a release runtime that does not admit the operation.
  static const _releaseCodes = {
    'RELEASE_AUTHORITY_UNAVAILABLE',
    'RELEASE.AUTHORITY.UNAVAILABLE',
  };

  static Object? _code(Object? body) {
    if (body is! Map) return null;
    final error = body['error'];
    return error is Map ? error['code'] : body['code'];
  }
}

enum _Failure { offline, refused, unauthenticated, failed }
