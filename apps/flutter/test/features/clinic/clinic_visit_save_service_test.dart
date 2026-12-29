// INV-CONTRACT-014 — falsifier "accepting a two-decimal temperature for a
// one-decimal column and DTO".
//
// The clinic visit temperature column and its replay DTO carry at most one
// decimal. A two-decimal reading was acknowledged as durably saved and then
// refused by every replay, so save() must refuse it before signing the work
// off — online or offline — and a one-decimal reading must still reach the
// canonical route unchanged.

import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/clinic/screens/clinic_visit_save_service.dart';

/// A real student UUID — save() refuses non-UUID student ids.
const _studentUuid = '11111111-1111-4111-8111-111111111111';

({ClinicVisitSaveService service, List<Map<String, dynamic>> posts}) _service({
  required bool online,
}) {
  final posts = <Map<String, dynamic>>[];
  final service = ClinicVisitSaveService.withDeps(
    apiPost: (path, body) async => posts.add(body),
    isOnline: () => online,
  );
  return (service: service, posts: posts);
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
      expect(ctx.posts, isEmpty);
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
