import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/clinic/data/clinic_visit_history_cache.dart';
import 'package:brightpath/features/clinic/models/clinic_visit.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

ClinicVisit _visit(String id, String date, String complaint) => ClinicVisit(
      id: id,
      studentId: 'student-$id',
      complaint: complaint,
      visitDate: date,
      visitTime: '09:00:00',
      createdAt: '${date}T09:00:00.000Z',
    );

void main() {
  late AppDatabase db;
  late ClinicVisitHistoryCache cache;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    cache = ClinicVisitHistoryCache(db.clinicVisitsDao);
  });
  tearDown(() => db.close());

  test('[R101-5 regression] authoritative replacement prunes missing visits',
      () async {
    await cache.store(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: [
        _visit('deleted-visit', '2026-08-11', 'must disappear'),
        _visit('retained-visit', '2026-08-10', 'old retained payload'),
      ],
    );
    await cache.store(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: [
        _visit('retained-visit', '2026-08-10', 'authoritative update'),
        _visit('new-visit', '2026-08-12', 'new authoritative row'),
      ],
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(refreshed, hasLength(2));
    expect(refreshed.map((visit) => visit.id).toSet(), {
      'retained-visit',
      'new-visit',
    });
    expect(
      refreshed.singleWhere((visit) => visit.id == 'retained-visit').complaint,
      'authoritative update',
    );
    expect(refreshed.any((visit) => visit.id == 'deleted-visit'), isFalse);
  });

  test('[R101-5 regression] authoritative empty replacement clears owner',
      () async {
    await cache.store(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: [_visit('deleted-visit', '2026-08-11', 'must disappear')],
    );
    await cache.store(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: const [],
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(refreshed, isEmpty);
    expect(refreshed.length, 0);
  });

  test('[R101-5 preservation] offline read serves the stored tagged snapshot',
      () async {
    await cache.store(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: [
        _visit('offline-a', '2026-08-12', 'offline headache'),
        _visit('offline-b', '2026-08-11', 'offline fever'),
      ],
    );

    final offline = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(offline, hasLength(2));
    expect(offline.map((visit) => visit.id), ['offline-a', 'offline-b']);
    expect(offline.map((visit) => visit.complaint), [
      'offline headache',
      'offline fever',
    ]);
  });

  test('[R101-5 preservation] date refresh retains other days', () async {
    await cache.store(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: [
        _visit('today-deleted', '2026-08-12', 'deleted today'),
        _visit('older-retained', '2026-08-11', 'retained yesterday'),
      ],
    );
    await cache.store(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: const [],
      replaceVisitDate: '2026-08-12',
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(refreshed, hasLength(1));
    expect(refreshed.single.id, 'older-retained');
    expect(refreshed.single.complaint, 'retained yesterday');
  });
}
