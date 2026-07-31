import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/grades/data/grade_entry_snapshot_cache.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_base_versions.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('assessment snapshots require matching tenant and user scopes',
      () async {
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);
    final owner = GradeEntrySnapshotCache(
      database.gradesDao,
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    await owner.writeAssessments(
      'class-1',
      const [
        AssessmentInfo(
          id: 'assessment-1',
          name: 'Midterm',
          maxMarks: 50,
        ),
      ],
    );

    expect((await owner.readAssessments('class-1'))?.assessments, hasLength(1));
    await owner.writeSnapshot(
      'class-1',
      'assessment-1',
      GradeEntrySnapshot(
        entries: [
          GradeEntryModel(
            studentId: 'student-1',
            studentName: 'Ada',
            maxMarks: 50,
          ),
        ],
        sectionByStudent: const {'student-1': 'section-1'},
        baseVersions: const {
          'student-1': GradeBaseRow(updatedAt: '2026-07-31T00:00:00Z'),
        },
      ),
    );
    final otherUser = GradeEntrySnapshotCache(
      database.gradesDao,
      tenantId: 'tenant-1',
      userId: 'teacher-2',
    );
    final otherTenant = GradeEntrySnapshotCache(
      database.gradesDao,
      tenantId: 'tenant-2',
      userId: 'teacher-1',
    );
    expect(await otherUser.readAssessments('class-1'), isNull);
    expect(await otherTenant.readAssessments('class-1'), isNull);
    expect(
      await otherUser.readSnapshot('class-1', 'assessment-1', 50),
      isNull,
    );
    expect(
      await otherTenant.readSnapshot('class-1', 'assessment-1', 50),
      isNull,
    );
  });
}
