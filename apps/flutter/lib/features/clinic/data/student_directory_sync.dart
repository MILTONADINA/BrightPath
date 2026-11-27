import 'dart:convert';

import 'package:drift/drift.dart' show Value;
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/snapshot_materialization_limit.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/app_database.dart';
import '../../../core/database/daos/students_dao.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/connectivity_monitor.dart';
import 'student_directory_page.dart';
import 'student_option.dart';

typedef StudentDirectoryPageApi = Future<dynamic> Function(
  int page,
  int limit,
);
typedef DirectoryOnlineCheck = bool Function();
typedef DirectoryTenantId = String? Function();
typedef ReplaceStudentDirectoryCache = Future<void> Function(
  String tenantId,
  List<StudentOption> students,
);

/// Downloads a complete, minimal active-student snapshot for offline clinic
/// lookup. Cache replacement happens only after every page succeeds, so a
/// failed or tenant-switched download cannot erase a prior working directory.
class StudentDirectorySyncService {
  final StudentDirectoryPageApi _pageApi;
  final DirectoryOnlineCheck _isOnline;
  final DirectoryTenantId _tenantId;
  final ReplaceStudentDirectoryCache _replaceCache;
  final int _maxRows;
  final int _pageSize;

  const StudentDirectorySyncService.withDeps({
    required StudentDirectoryPageApi pageApi,
    required DirectoryOnlineCheck isOnline,
    required DirectoryTenantId tenantId,
    required ReplaceStudentDirectoryCache replaceCache,
    int maxRows = defaultSnapshotMaterializationMaxRows,
    int pageSize = StudentDirectorySyncService.pageSize,
  })  : _pageApi = pageApi,
        _isOnline = isOnline,
        _tenantId = tenantId,
        _replaceCache = replaceCache,
        _maxRows = maxRows,
        _pageSize = pageSize;

  static const pageSize = 100;

  Future<void> prime() async {
    if (!_isOnline()) return;
    final tenantId = _tenantId();
    if (tenantId == null || tenantId.isEmpty) return;

    try {
      for (var attempt = 0; attempt < 2; attempt++) {
        try {
          final snapshot = await _loadSnapshot(tenantId);
          if (_tenantId() != tenantId) return;
          await _replaceCache(tenantId, snapshot);
          return;
        } on StudentDirectorySnapshotChanged {
          if (attempt == 1) rethrow;
        }
      }
    } on SnapshotMaterializationLimitExceeded {
      rethrow;
    } on StudentDirectorySnapshotChanged {
      rethrow;
    } catch (error) {
      debugPrint('[ClinicDirectory] prime failed; keeping prior cache: $error');
    }
  }

  Future<List<StudentOption>> _loadSnapshot(String tenantId) async {
    final snapshot = <String, StudentOption>{};
    String? snapshotVersion;
    var page = 1;
    while (true) {
      if (_tenantId() != tenantId) return const [];
      final parsed = parseStudentDirectoryPage(
        await _pageApi(page, _pageSize),
        requestedPage: page,
        requestedLimit: _pageSize,
      );
      if (_tenantId() != tenantId) return const [];
      if (snapshotVersion == null) {
        snapshotVersion = parsed.snapshotVersion;
      } else if (snapshotVersion != parsed.snapshotVersion) {
        throw const StudentDirectorySnapshotChanged();
      }
      for (final student in parsed.students) {
        if (!snapshot.containsKey(student.id)) {
          assertSnapshotMaterializationWithinLimit(
            snapshotName: 'Clinic student directory',
            currentRows: snapshot.length,
            incomingRows: 1,
            maxRows: _maxRows,
          );
        }
        snapshot[student.id] = student;
      }
      if (!parsed.hasMore) {
        if (snapshot.length != parsed.total) {
          throw const StudentDirectorySnapshotChanged();
        }
        return snapshot.values.toList(growable: false);
      }
      page++;
    }
  }
}

final studentDirectorySyncProvider = Provider<StudentDirectorySyncService>(
  (ref) {
    StudentsDao dao() => ref.read(appDatabaseProvider).studentsDao;
    return StudentDirectorySyncService.withDeps(
      pageApi: (page, limit) async {
        final response = await ref.read(apiClientProvider).get<dynamic>(
          '/students',
          queryParameters: {
            'status': 'active',
            'page': page,
            'limit': limit,
          },
        );
        return response.data;
      },
      isOnline: () => ref.read(isOnlineProvider),
      tenantId: () => ref.read(authProvider).tenantId,
      replaceCache: (tenantId, students) {
        final syncedAt = DateTime.now().toUtc();
        return dao().replaceActiveDirectoryForTenant(
          tenantId,
          [
            for (final student in students)
              CachedStudentsCompanion(
                id: Value(student.id),
                data: Value(jsonEncode(student.toJson())),
                tenantId: Value(tenantId),
                syncedAt: Value(syncedAt),
              ),
          ],
        );
      },
    );
  },
);

/// Watching this provider primes on clinic entry and retries when connectivity
/// or the authenticated tenant changes.
final clinicStudentDirectoryPrimeProvider = FutureProvider.autoDispose<void>(
  (ref) async {
    ref.watch(isOnlineProvider);
    ref.watch(authProvider.select((state) => state.tenantId));
    await ref.read(studentDirectorySyncProvider).prime();
  },
);
