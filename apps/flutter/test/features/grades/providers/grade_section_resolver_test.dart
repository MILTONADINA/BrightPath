import 'package:brightpath/features/grades/providers/grade_section_resolver.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const parent = '88888888-8888-4888-8888-888888888888';
  const otherParent = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const section = '55555555-5555-4555-8555-555555555555';
  const otherSection = '99999999-9999-4999-8999-999999999999';

  test(
    'resolves the section whose nested parent matches the selected class',
    () {
      final resolved = resolveGradeSectionsByStudent(
        [
          {
            'id': '11111111-1111-4111-8111-111111111111',
            'student_enrollments': [
              {
                'class_sections': {
                  'id': otherSection,
                  'classes': {'id': otherParent},
                },
              },
              {
                'class_sections': {
                  'id': section,
                  'classes': {'id': parent},
                },
              },
            ],
          },
        ],
        parent,
      );

      expect(
        resolved['11111111-1111-4111-8111-111111111111'],
        section,
        reason: 'the first enrollment may belong to a different parent class',
      );
    },
  );

  test('omits missing or ambiguous section matches instead of guessing', () {
    final resolved = resolveGradeSectionsByStudent(
      [
        {
          'id': '11111111-1111-4111-8111-111111111111',
          'student_enrollments': <Map<String, dynamic>>[],
        },
        {
          'id': '22222222-2222-4222-8222-222222222222',
          'student_enrollments': [
            {
              'class_sections': {
                'id': section,
                'classes': {'id': parent},
              },
            },
            {
              'class_sections': {
                'id': otherSection,
                'classes': {'id': parent},
              },
            },
          ],
        },
      ],
      parent,
    );

    expect(resolved, isEmpty);
  });

  test('uses the assessment term to disambiguate repeated class enrollments',
      () {
    const firstTerm = '11111111-aaaa-4111-8111-111111111111';
    const assessmentTerm = '22222222-bbbb-4222-8222-222222222222';
    final resolved = resolveGradeSectionsByStudent(
      [
        {
          'id': '33333333-3333-4333-8333-333333333333',
          'student_enrollments': [
            {
              'term_id': firstTerm,
              'class_sections': {
                'id': section,
                'classes': {'id': parent},
              },
            },
            {
              'term_id': assessmentTerm,
              'class_sections': {
                'id': otherSection,
                'classes': {'id': parent},
              },
            },
          ],
        },
      ],
      parent,
      assessmentTermId: assessmentTerm,
    );

    expect(
      resolved['33333333-3333-4333-8333-333333333333'],
      otherSection,
      reason: 'the grade must target the enrollment for the assessment term',
    );
  });

  test('falls back to one year-wide enrollment when its term is null', () {
    final resolved = resolveGradeSectionsByStudent(
      [
        {
          'id': '44444444-4444-4444-8444-444444444444',
          'student_enrollments': [
            {
              'term_id': null,
              'class_sections': {
                'id': section,
                'classes': {'id': parent},
              },
            },
          ],
        },
      ],
      parent,
      assessmentTermId: '22222222-bbbb-4222-8222-222222222222',
    );

    expect(resolved['44444444-4444-4444-8444-444444444444'], section);
  });
}
