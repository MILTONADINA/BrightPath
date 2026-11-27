// test/features/messaging/repositories/messages_repository_test_helpers.dart
//
// Shared fakes and fixtures for MessagesRepository split tests.

import 'package:dio/dio.dart';
import 'package:brightpath/core/api/api_client.dart';

import '../../../helpers/fake_secure_storage.dart';

class FakeApiClient extends ApiClient {
  final Map<String, dynamic> _getResponses;
  final Map<String, dynamic> _postResponses;
  final Map<String, dynamic> _patchResponses;

  FakeApiClient({
    Map<String, dynamic> getResponses = const {},
    Map<String, dynamic> postResponses = const {},
    Map<String, dynamic> patchResponses = const {},
  })  : _getResponses = getResponses,
        _postResponses = postResponses,
        _patchResponses = patchResponses,
        super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    // Support path-prefix matching for /messages/conversations/:id
    final key = _getResponses.keys.firstWhere(
      (k) => path == k || path.startsWith(k),
      orElse: () => path,
    );
    final data = _getResponses[key];
    if (data == null) throw Exception('No fake GET response for $path');
    return Response<T>(
      data: data as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    final responseData = _postResponses[path];
    if (responseData == null) throw Exception('No fake POST response for $path');
    return Response<T>(
      data: responseData as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    final responseData = _patchResponses[path] ?? <String, dynamic>{};
    return Response<T>(
      data: responseData as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

final nowStr = DateTime.now().toIso8601String();

Map<String, dynamic> messageJson({
  String id = 'msg-1',
  String conversationId = 'conv-1',
  String content = 'Hello',
  String senderId = 'user-1',
  String? clientMessageId,
}) =>
    {
      'id': id,
      'conversationId': conversationId,
      'sender': {'id': senderId, 'displayName': 'Alice'},
      'content': content,
      'contentType': 'text',
      'isEdited': false,
      'createdAt': nowStr,
      if (clientMessageId != null) 'clientMessageId': clientMessageId,
    };

Map<String, dynamic> conversationJson({
  String id = 'conv-1',
  String type = 'direct',
  String? title,
}) =>
    {
      'id': id,
      'type': type,
      if (title != null) 'title': title,
      'participants': <Map<String, dynamic>>[],
      'unreadCount': 0,
      'createdAt': nowStr,
    };
