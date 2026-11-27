// End-to-end contract tests for the two grade-scale defects, driven through
// the code that actually persists a grade.
//
// F0023 — an administrator deactivates a band (`is_active: false`). The band
// must not be selected for a mark and must never be PERSISTED as the explicit
// `letter_grade` the backend trusts.
//
// This mirrors the canonical backend: calculateLetterGrade in
// backend/src/grades/grades-scale.helper.ts filters `isActiveBand` (`(is_active
// ?? isActive) !== false`) BEFORE any selection, including the below-all-minima
// floor, and only falls through to its default A-F ladder when every band is
// retired — see backend/src/grades/grades-scale-active-band.spec.ts.
//
// F0022 — an administrator configures a band label longer than 5 characters
// (legal: the scale DTOs allow 20). Both write contracts cap letter_grade at 5,
// so the row must be refused up front with an actionable message rather than
// sent (opaque 400) or enqueued (a sync op that 400s on every replay until it
// dead-letters and the marks are lost with no visible cause).

import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';
import 'package:brightpath/features/grades/providers/grade_save_service.dart';
import 'package:brightpath/features/grades/providers/grade_versioned_online_save.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../core/offline/intent/intent_test_support.dart'
    show Harness;
import '../../../helpers/fake_secure_storage.dart';

const _kStudent = '11111111-1111-4111-8111-111111111111';
const _kSubject = '22222222-2222-4222-8222-222222222222';
const _kTerm = '33333333-3333-4333-8333-333333333333';
const _kAssessment = '44444444-4444-4444-8444-444444444444';
const _kSection = '55555555-5555-4555-8555-555555555555';
const _kTenant = '66666666-6666-4666-8666-666666666666';

List<GradeScaleBand> _scale(List<Map<String, dynamic>> raw) => [
      for (final band in raw) GradeScaleBand.fromJson(band),
    ];

/// Exactly what `GET /grading/scale` serves: the stored grade_ranges objects.
final _topBandDeactivated = _scale([
  {'grade': 'OFF', 'min_score': 90, 'is_active': false},
  {'grade': 'LIVE', 'min_score': 80, 'is_active': true},
  {'grade': 'FAIL', 'min_score': 0, 'is_active': true},
]);

final _allBandsActive = _scale([
  {'grade': 'TOP', 'min_score': 90, 'is_active': true},
  {'grade': 'LIVE', 'min_score': 80, 'is_active': true},
  {'grade': 'FAIL', 'min_score': 0, 'is_active': true},
]);

/// A legal configured scale whose top label exceeds the 5-char write cap.
final _longLabelScale = _scale([
  {'grade': 'Distinction', 'min_score': 90, 'is_active': true},
  {'grade': 'Pass', 'min_score': 50, 'is_active': true},
  {'grade': 'Fail', 'min_score': 0, 'is_active': true},
]);

Map<String, dynamic> _payload(List<GradeScaleBand> scale, {double marks = 95}) {
  final payload = GradeSaveService.buildPayload(
    assessmentId: _kAssessment,
    tenantId: _kTenant,
    filledEntries: [
      GradeEntryModel(
        studentId: _kStudent,
        studentName: 'Ada',
        maxMarks: 100,
        marksObtained: marks,
      ),
    ],
    classSectionByStudent: const {_kStudent: _kSection},
    subjectId: _kSubject,
    termId: _kTerm,
    gradeScale: scale,
  );
  return payload;
}

class _Recorder {
  final List<List<Map<String, dynamic>>> posted = [];
  final List<SyncOperation> enqueued = [];

  GradeSaveService service({bool isOnline = true}) => GradeSaveService.withDeps(
        apiPost: (path, body) async {
          expect(path, '/grades/bulk-upsert');
          posted.add(
            (body as List).cast<Map<String, dynamic>>(),
          );
        },
        isOnline: () => isOnline,
        enqueueSync: (operations) async => enqueued.addAll(operations),
        tenantIdProvider: () => _kTenant,
        userIdProvider: () => 'teacher-1',
      );
}

/// Records `/sync/record/grades` writes for the version-aware path.
class _VersionedApi extends ApiClient {
  _VersionedApi() : super(storage: FakeSecureStorage());

  final List<Map<String, dynamic>> posts = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(Map<String, dynamic>.from(data as Map));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

Map<String, dynamic> _versionedPayload(List<GradeScaleBand> scale) {
  final payload = _payload(scale);
  for (final row in (payload['grades'] as List).cast<Map<String, dynamic>>()) {
    row['base_updated_at'] = '2026-08-01T10:00:00.000Z';
  }
  return payload;
}

void main() {
  group('F0023 — a deactivated band is never persisted', () {
    test('the bulk-upsert row carries the live band, not the deactivated one',
        () async {
      final recorder = _Recorder();

      final result =
          await recorder.service().save(_payload(_topBandDeactivated));

      expect(result.success, isTrue);
      expect(recorder.posted, hasLength(1));
      expect(recorder.posted.single, hasLength(1),
          reason: 'guard against a vacuous batch',);
      expect(recorder.posted.single.single['letter_grade'], 'LIVE');
    });

    test('the queued offline op carries the live band too', () async {
      final recorder = _Recorder();

      final result = await recorder
          .service(isOnline: false)
          .save(_payload(_topBandDeactivated));

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(recorder.enqueued, hasLength(1));
      expect(recorder.enqueued.single.data['letter_grade'], 'LIVE');
    });

    test('PRESERVATION: an all-active scale still persists its top band',
        () async {
      final recorder = _Recorder();

      final result = await recorder.service().save(_payload(_allBandsActive));

      expect(result.success, isTrue);
      expect(recorder.posted.single, hasLength(1));
      expect(recorder.posted.single.single['letter_grade'], 'TOP');
    });
  });

  group('F0022 — an over-long configured label is refused, not lost', () {
    test('online: nothing is sent and the message names the band', () async {
      final recorder = _Recorder();

      final result = await recorder.service().save(_payload(_longLabelScale));

      expect(result.success, isFalse);
      expect(result.errorMessage, contains('Distinction'));
      expect(recorder.posted, isEmpty,
          reason: 'an opaque 400 is not an acceptable outcome',);
    });

    test('offline: no poison op is queued', () async {
      final recorder = _Recorder();

      final result = await recorder
          .service(isOnline: false)
          .save(_payload(_longLabelScale));

      expect(result.success, isFalse);
      expect(result.errorMessage, contains('Distinction'));
      expect(
        recorder.enqueued,
        isEmpty,
        reason: 'a queued op would 400 on every replay, then dead-letter and '
            'lose the marks silently',
      );
    });

    test('the version-aware path refuses it before any write', () async {
      final api = _VersionedApi();
      final enqueued = <SyncOperation>[];

      final result = await saveVersionedGradesOnline(
        api: api,
        enqueueSync: (operations) async => enqueued.addAll(operations),
        payload: _versionedPayload(_longLabelScale),
        tenantId: _kTenant,
        userId: 'teacher-1',
      );

      expect(result.success, isFalse);
      expect(result.errorMessage, contains('Distinction'));
      expect(api.posts, isEmpty);
      expect(enqueued, isEmpty);
    });

    test('PRESERVATION: a label at the 5-char cap still saves online',
        () async {
      final recorder = _Recorder();
      final scale = _scale([
        {'grade': 'Distn', 'min_score': 90, 'is_active': true},
        {'grade': 'Fail', 'min_score': 0, 'is_active': true},
      ]);

      final result = await recorder.service().save(_payload(scale));

      expect(result.success, isTrue);
      expect(recorder.posted.single, hasLength(1));
      expect(recorder.posted.single.single['letter_grade'], 'Distn');
    });

    test('PRESERVATION: a label at the cap still queues offline', () async {
      final recorder = _Recorder();
      final scale = _scale([
        {'grade': 'Distn', 'min_score': 90, 'is_active': true},
        {'grade': 'Fail', 'min_score': 0, 'is_active': true},
      ]);

      final result =
          await recorder.service(isOnline: false).save(_payload(scale));

      expect(result.success, isTrue);
      expect(recorder.enqueued, hasLength(1));
      expect(recorder.enqueued.single.data['letter_grade'], 'Distn');
    });

    test('PRESERVATION: the version-aware path still writes a legal label',
        () async {
      final h = Harness(
        active: IntentPartition.require(
          principalId: 'teacher-1',
          tenantId: _kTenant,
          schoolId: 'school-1',
        ),
      );
      final scale = _scale([
        {'grade': 'Distn', 'min_score': 90, 'is_active': true},
        {'grade': 'Fail', 'min_score': 0, 'is_active': true},
      ]);

      final result = await saveVersionedGradesOnline(
        api: _VersionedApi(),
        enqueueSync: (operations) async {},
        intents: IntentSaveContext(
          partition: () => h.active,
          author: h.author,
          sendNow: h.dispatcher.sendNow,
          isOnline: () => true,
        ),
        payload: _versionedPayload(scale),
        tenantId: _kTenant,
        userId: 'teacher-1',
      );

      expect(result.success, isTrue);
      final sent = h.transport.sentBatches.single.single;
      expect((sent['payload'] as Map)['letter_grade'], 'Distn');
      expect(result.acceptedStudentIds, {_kStudent});
    });
  });
}
