import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/native_transport_session.dart';

class _RecordingAdapter implements HttpClientAdapter {
  RequestOptions? request;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    request = options;
    return ResponseBody.fromBytes(
      utf8.encode('{}'),
      201,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

void main() {
  test(
      'generated bulk-upsert contract serializes through the authenticated '
      'ApiClient Dio', () async {
    final storage = FakeSecureStorage();
    installTransportSession(storage, 'real-test-jwt');
    final client = ApiClient(storage: storage);
    final adapter = _RecordingAdapter();
    client.dio.httpClientAdapter = adapter;

    final grade = CreateGradeDto(
      (builder) => builder
        ..tenantId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
        ..studentId = '11111111-1111-4111-8111-111111111111'
        ..subjectId = '22222222-2222-4222-8222-222222222222'
        ..assessmentId = '33333333-3333-4333-8333-333333333333'
        ..classId = '44444444-4444-4444-8444-444444444444'
        ..termId = '55555555-5555-4555-8555-555555555555'
        ..marksObtained = 87.5
        ..maxMarks = 100
        ..letterGrade = 'A'
        ..remarks = 'Strong work',
    );

    await client.bulkUpsertGrades([grade]);

    final request = adapter.request!;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/grades/bulk-upsert');
    expect(request.headers['Authorization'], 'Bearer real-test-jwt');
    expect(request.headers['X-BrightPath-Surface'], 'app-flutter');
    expect(request.contentType, Headers.jsonContentType);
    expect(request.data, [
      {
        'tenant_id': 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'student_id': '11111111-1111-4111-8111-111111111111',
        'subject_id': '22222222-2222-4222-8222-222222222222',
        'assessment_id': '33333333-3333-4333-8333-333333333333',
        'class_id': '44444444-4444-4444-8444-444444444444',
        'term_id': '55555555-5555-4555-8555-555555555555',
        'marks_obtained': 87.5,
        'max_marks': 100,
        'letter_grade': 'A',
        'remarks': 'Strong work',
      },
    ]);
    expect(
      (request.data as List).single,
      isNot(contains('class_section_id')),
    );
  });
}
