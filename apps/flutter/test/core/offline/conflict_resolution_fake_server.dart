// test/core/offline/conflict_resolution_fake_server.dart
//
// A stand-in for the three sync write rules the server applies today, so a
// keep-mine replay is judged by what the server would do with it and not by
// what the client hopes:
//  * attendance (backend/src/sync/sync-upsert.runners.ts): an existing record
//    takes a push only with the base version it was built on;
//  * grades: without a base, only an `overwrite` intent replaces a differing
//    grade; with a base, a newer server row refuses;
//  * clinic visits (sync-clinic.runner.ts): without a base an existing visit
//    is a no-op success; with a base, a newer server row refuses.

import 'dart:convert';

import 'package:dio/dio.dart';

import 'sync_service_test_helpers.dart';

class ServerRow {
  ServerRow(this.fields, this.updatedAt);

  Map<String, dynamic> fields;
  String updatedAt;
}

class FakeSyncServer extends RecordingApiClient {
  final Map<String, ServerRow> rows = {};

  /// Every body received, as sent (deep copy).
  final List<Map<String, dynamic>> sent = [];

  /// Writes the server actually applied.
  int effects = 0;

  /// Applies the next write and then loses the answer.
  bool loseNextResponse = false;

  /// Omits `server_updated_at` from refusals.
  bool refuseWithoutVersion = false;

  /// Set to refuse in the versioned shape that names a stored server conflict
  /// (sync-operation-conflict-result.ts): `conflict_id`, `server_version`.
  String? conflictId;

  int _tick = 0;

  String nextVersion() =>
      DateTime.utc(2026, 7, 31, 8, ++_tick).toIso8601String();

  /// Seeds or changes a row the way another device would.
  String write(String id, Map<String, dynamic> fields) {
    final version = nextVersion();
    rows[id] = ServerRow(_stored(fields), version);
    return version;
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    final body = jsonDecode(jsonEncode(data)) as Map<String, dynamic>;
    sent.add(body);
    final table = path.split('/').last;
    final id = body['id'] as String;
    final existing = rows[id];
    if (existing != null) {
      final base = body['_base_updated_at'] as String?;
      final newer = base != null &&
          DateTime.parse(existing.updatedAt).isAfter(DateTime.parse(base));
      if (table == 'attendance_records' &&
          (base == null || newer || _refusesRegisterWrite(existing, body))) {
        throw _refusal(path, id, existing);
      }
      if (table == 'grades') {
        final strict = base == null && body['_client_intent'] != 'overwrite';
        if (strict && !_same(existing.fields, _stored(body))) {
          throw _refusal(path, id, existing);
        }
        if (strict) return _ok<T>(path);
        if (newer) throw _refusal(path, id, existing);
      }
      if (table == 'security_rounds') {
        if (base == null) return _ok<T>(path);
        if (newer) throw _refusal(path, id, existing);
      }
    }
    effects++;
    rows[id] = ServerRow(_stored(body), nextVersion());
    if (loseNextResponse) {
      loseNextResponse = false;
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    return _ok<T>(path);
  }

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    calls.add('GET $path');
    if (path == '/attendance/records') {
      final match = rows.entries.where(
        (e) =>
            e.value.fields['class_id'] == queryParameters?['class_id'] &&
            e.value.fields['date'] == queryParameters?['date'],
      );
      return _ok<T>(path, {
        'data': {
          'data': [for (final e in match) _record(e.key, e.value)],
        },
      });
    }
    final id = path.split('/').last;
    final row = rows[id];
    return _ok<T>(path, {'data': row == null ? null : _record(id, row)});
  }

  Map<String, dynamic> _record(String id, ServerRow row) => {
        ...row.fields,
        'id': id,
        'updated_at': row.updatedAt,
        if (row.fields['entries'] != null)
          'attendance_entries': row.fields['entries'],
      };

  /// An approved register takes no entries, and a sync push carries no
  /// correction reason, so no committed mark can be changed by one
  /// (sync-upsert.runners.ts, `rewritesCommittedMark`).
  static bool _refusesRegisterWrite(
    ServerRow row,
    Map<String, dynamic> body,
  ) {
    final entries = body['entries'] as List? ?? const [];
    final status = row.fields['status'];
    if (status == 'approved') return entries.isNotEmpty;
    if (status == 'draft') return false;
    final stored = {
      for (final e in row.fields['entries'] as List? ?? const [])
        (e as Map)['student_id']: e['status'],
    };
    return entries.any((e) {
      final prior = stored[(e as Map)['student_id']];
      return prior != null && prior != e['status'];
    });
  }

  DioException _refusal(String path, String id, ServerRow row) {
    final options = RequestOptions(path: path);
    final record = _record(id, row)..remove('entries');
    return DioException(
      requestOptions: options,
      type: DioExceptionType.badResponse,
      response: Response<Object?>(
        requestOptions: options,
        statusCode: 409,
        data: {
          'error': {
            'code': 'SYNC_CONFLICT',
            'message': 'Record was modified by another client',
            'details': {
              'server_id': id,
              if (!refuseWithoutVersion) 'server_updated_at': row.updatedAt,
              if (conflictId == null) 'server_record': record,
              if (conflictId != null) 'conflict_id': conflictId,
              if (conflictId != null) 'server_version': record,
            },
          },
        },
      ),
    );
  }

  static Map<String, dynamic> _stored(Map<String, dynamic> body) => {
        for (final e in body.entries)
          if (!e.key.startsWith('_')) e.key: e.value,
      };

  static bool _same(Map<String, dynamic> a, Map<String, dynamic> b) =>
      jsonEncode(a) == jsonEncode(b);

  static Response<T> _ok<T>(String path, [Object? body]) => Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: body as T?,
      );
}

/// The stored conflict state of a queued row, decoded; empty when the row is
/// plainly held for review.
Map<String, dynamic> storedConflict(Map<String, dynamic> json) {
  final stored = json['conflictStrategy'] as String;
  if (!stored.startsWith('{')) return const {};
  return jsonDecode(stored) as Map<String, dynamic>;
}

Map<String, dynamic> gradeFields(String id, num marks) => {
      'id': id,
      'student_id': 'student-1',
      'subject_id': 'subject-1',
      'assessment_id': 'assessment-1',
      'class_section_id': 'section-1',
      'term_id': 'term-1',
      'marks_obtained': marks,
      'max_marks': 100,
    };

/// One register with [mark] for student-1. [register] is the parent's
/// lifecycle status; [added] is a mark for a second pupil.
Map<String, dynamic> registerFields(
  String id,
  String mark, {
  String register = 'submitted',
  String? added,
}) =>
    {
      'id': id,
      'class_id': 'class-1',
      'date': '2026-07-31',
      'status': register,
      'entries': [
        {'student_id': 'student-1', 'status': mark},
        if (added != null) {'student_id': 'student-2', 'status': added},
      ],
    };
