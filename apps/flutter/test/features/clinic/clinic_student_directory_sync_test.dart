import 'dart:convert';
import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/clinic/data/student_directory_sync.dart';
import 'package:brightpath/features/clinic/data/student_lookup_service.dart';
import 'package:brightpath/features/clinic/data/student_option.dart';

const _tenantA = 'tenant-a';
const _tenantB = 'tenant-b';
const _pageOneId = 'aaaaaaaa-1111-4111-8111-111111111111';
const _pageTwoId = 'bbbbbbbb-2222-4222-8222-222222222222';
const _withdrawnId = 'cccccccc-3333-4333-8333-333333333333';
const _otherTenantId = 'dddddddd-4444-4444-8444-444444444444';

Map<String, dynamic> _row(
  String id,
  String firstName,
  String lastName,
  String admissionNumber, {
  String status = 'active',
}) =>
    {
      'id': id,
      'first_name': firstName,
      'last_name': lastName,
      'admission_number': admissionNumber,
      'current_status': status,
    };

CachedStudentsCompanion _cached(
  String tenantId,
  StudentOption student,
) =>
    CachedStudentsCompanion(
      id: Value(student.id),
      tenantId: Value(tenantId),
      data: Value(jsonEncode(student.toJson())),
      syncedAt: Value(DateTime.utc(2026, 7, 31)),
    );

StudentLookupService _offlineLookup(AppDatabase db, String tenantId) =>
    StudentLookupService.withDeps(
      searchApi: (_) => throw StateError('offline lookup called the API'),
      isOnline: () => false,
      tenantId: () => tenantId,
      cacheSearch: (scope, lowerQuery) async {
        final matches = <StudentOption>[];
        for (final row in await db.studentsDao.getAllForTenant(scope)) {
          final decoded = jsonDecode(row.data) as Map<String, dynamic>;
          final option = StudentOption.fromJson(decoded);
          if (option != null && option.matches(lowerQuery)) matches.add(option);
        }
        return matches;
      },
      cacheWrite: (_, __) async {},
    );

void main() {
  test(
    'online prime persists page 2 and removes stale active-tenant rows',
    () async {
      final directory =
          await Directory.systemTemp.createTemp('clinic-directory-sync-');
      final databaseFile = File('${directory.path}/brightpath.sqlite');
      final onlineDb = AppDatabase(NativeDatabase(databaseFile));

      final withdrawn = StudentOption.fromJson(
        _row(
          _withdrawnId,
          'Wanjiku',
          'Withdrawn',
          'OLD-1',
          status: 'withdrawn',
        ),
      )!;
      final otherTenant = StudentOption.fromJson(
        _row(_otherTenantId, 'Tenant', 'Two', 'TWO-1'),
      )!;
      await onlineDb.studentsDao.upsertFromApi([
        _cached(_tenantA, withdrawn),
        _cached(_tenantB, otherTenant),
      ]);

      final requestedPages = <int>[];
      final sync = StudentDirectorySyncService.withDeps(
        pageApi: (page, limit) async {
          requestedPages.add(page);
          expect(limit, 100);
          return switch (page) {
            1 => {
                'data': [_row(_pageOneId, 'Amina', 'Kamau', 'ADM-1')],
                'meta': {'hasMore': true},
              },
            2 => {
                'data': [_row(_pageTwoId, 'Zuri', 'Otieno', 'ADM-101')],
                'meta': {'hasMore': false},
              },
            _ => throw StateError('unexpected page $page'),
          };
        },
        isOnline: () => true,
        tenantId: () => _tenantA,
        replaceCache: (tenantId, students) =>
            onlineDb.studentsDao.replaceActiveDirectoryForTenant(
          tenantId,
          students.map((student) => _cached(tenantId, student)).toList(),
        ),
      );

      await sync.prime();
      expect(requestedPages, [1, 2]);
      await onlineDb.close();

      final offlineDb = AppDatabase(NativeDatabase(databaseFile));
      try {
        final offline = _offlineLookup(offlineDb, _tenantA);
        expect(
          (await offline.search('Zuri')).map((student) => student.id),
          [_pageTwoId],
        );
        expect(await offline.search('Withdrawn'), isEmpty);
        expect(
          await offlineDb.studentsDao.getAllForTenant(_tenantB),
          hasLength(1),
        );
      } finally {
        await offlineDb.close();
        await directory.delete(recursive: true);
      }
    },
  );
}
