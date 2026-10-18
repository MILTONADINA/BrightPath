import 'package:brightpath/core/auth/role_implications.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('normalizes backend aliases before expanding implications', () {
    expect(expandRoleImplications([' School_Admin ']), ['admin']);
    expect(expandRoleImplications(['head_teacher']), ['principal']);
    expect(expandRoleImplications(['class_teacher']), [
      'class_teacher',
      'teacher',
    ]);
  });

  test('does not turn unrelated role names into capabilities', () {
    expect(expandRoleImplications(['teacher_assistant']), [
      'teacher_assistant',
    ]);
  });
}
