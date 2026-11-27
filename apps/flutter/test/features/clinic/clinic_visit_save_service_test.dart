// INV-CONTRACT-014 — falsifier "accepting a two-decimal temperature for a
// one-decimal column and DTO".
//
// The clinic visit temperature column and its replay DTO carry at most one
// decimal. A two-decimal reading was acknowledged as durably saved and then
// refused by every replay, so save() must refuse it before signing the work
// off as saved-on-device — online or offline — and a one-decimal reading must
// still reach the canonical route unchanged.

import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/clinic/screens/clinic_visit_save_service.dart';

/// A real student UUID — save() refuses non-UUID student ids.
const _studentUuid = '11111111-1111-4111-8111-111111111111';

({ClinicVisitSaveService service, List<Map<String, dynamic>> posts, int queued})
    _service({required bool online, bool postThrows = false}) {
  final posts = <Map<String, dynamic>>[];
  var queued = 0;
  final service = ClinicVisitSaveService.withDeps(
    apiPost: (path, body) async {
      if (postThrows) throw StateError('offline');
      posts.add(body);
    },
    isOnline: () => online,
    enqueueSync: (operation) async => queued += 1,
    tenantIdProvider: () => 'tenant-1',
    userIdProvider: () => 'user-1',
  );
  return (service: service, posts: posts, queued: queued);
}

void main() {
  test('a two-decimal temperature is refused before anything is saved',
      () async {
    for (final online in [true, false]) {
      final ctx = _service(online: online);
      final result = await ctx.service.save(
        studentId: _studentUuid,
        complaint: 'Fever',
        temperature: 37.25,
      );

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        'Temperature must use at most one decimal place.',
      );
      expect(result.savedOffline, isFalse);
      expect(ctx.posts, isEmpty);
      expect(ctx.queued, 0);
    }
  });

  test('a one-decimal temperature still reaches the canonical route', () async {
    final ctx = _service(online: true);
    final result = await ctx.service.save(
      studentId: _studentUuid,
      complaint: 'Fever',
      temperature: 37.2,
    );

    expect(result.success, isTrue);
    expect(ctx.posts, hasLength(1));
    expect(ctx.posts.single['temperature'], 37.2);
    expect(ctx.posts.single['complaint'], 'Fever');
  });
}
