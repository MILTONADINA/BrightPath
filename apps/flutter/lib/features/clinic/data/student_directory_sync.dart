import 'dart:convert';

import 'package:drift/drift.dart' show Value;
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/app_database.dart';
import '../../../core/database/daos/students_dao.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/connectivity_monitor.dart';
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

  const StudentDirectorySyncService.withDeps({
    required StudentDirectoryPageApi pageApi,
    required DirectoryOnlineCheck isOnline,
    required DirectoryTenantId tenantId,
    required ReplaceStudentDirectoryCache replaceCache,
  })  : _pageApi = pageApi,
        _isOnline = isOnline,
        _tenantId = tenantId,
        _replaceCache = replaceCache;

  static const pageSize = 100;

  Future<void> prime() async {
    if (!_isOnline()) return;
    final tenantId = _tenantId();
    if (tenantId == null || tenantId.isEmpty) return;

    final snapshot = <String, StudentOption>{};
    try {
      var page = 1;
      while (true) {
        if (_tenantId() != tenantId) return;
        final parsed = _parsePage(await _pageApi(page, pageSize));
        if (_tenantId() != tenantId) return;
        for (final student in parsed.students) {
          snapshot[student.id] = student;
        }
        if (!parsed.hasMore) break;
        page++;
      }
      await _replaceCache(tenantId, snapshot.values.toList());
    } catch (error) {
      debugPrint('[ClinicDirectory] prime failed; keeping prior cache: $error');
    }
  }

  static ({List<StudentOption> students, bool hasMore}) _parsePage(
    dynamic body,
  ) {
    if (body is! Map || body['data'] is! List || body['meta'] is! Map) {
      throw const FormatException('invalid student directory envelope');
    }
    final meta = body['meta'] as Map;
    final hasMore = meta['hasMore'];
    if (hasMore is! bool) {
      throw const FormatException('student directory has no pagination state');
    }

    final students = <StudentOption>[];
    for (final raw in body['data'] as List) {
      if (raw is! Map<String, dynamic>) {
        throw const FormatException('invalid student directory row');
      }
      final status = raw['current_status'];
      if (status is String && status.toLowerCase() != 'active') continue;
      final student = StudentOption.fromJson(raw);
      if (student == null) {
        throw const FormatException('student directory row has no UUID');
      }
      students.add(student);
    }
    return (students: students, hasMore: hasMore);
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
