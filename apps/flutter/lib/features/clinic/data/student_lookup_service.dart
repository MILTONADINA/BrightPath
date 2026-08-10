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

/// Runs the GET /students search and returns the raw response body.
typedef StudentSearchApi = Future<dynamic> Function(String query);

/// Returns true when the device currently has network connectivity.
typedef IsOnline = bool Function();

/// Returns the active tenant id, or null if none.
typedef TenantIdProvider = String? Function();

/// Searches the offline student cache for a tenant.
typedef CacheSearch = Future<List<StudentOption>> Function(
  String tenantId,
  String lowerQuery,
);

/// Writes search results into the offline student cache.
typedef CacheWrite = Future<void> Function(
  String tenantId,
  List<StudentOption> students,
);

/// Resolves a typed name/admission-number query to student UUIDs so forms can
/// bind writes (clinic visits) to a real `students.id`.
///
/// Online: GET /students?search= (ADMIN/TEACHER/FINANCE/NURSE/COUNSELOR/
/// PRINCIPAL), and the results are upserted into the Drift student cache so
/// the same lookup keeps working at the point of care when connectivity
/// drops. Offline (or when the API call fails): searches that cache. All
/// failure modes resolve to an empty list — the picker shows "no matches"
/// rather than crashing the form.
class StudentLookupService {
  final StudentSearchApi _searchApi;
  final IsOnline _isOnline;
  final TenantIdProvider _tenantId;
  final CacheSearch _cacheSearch;
  final CacheWrite _cacheWrite;

  const StudentLookupService.withDeps({
    required StudentSearchApi searchApi,
    required IsOnline isOnline,
    required TenantIdProvider tenantId,
    required CacheSearch cacheSearch,
    required CacheWrite cacheWrite,
  })  : _searchApi = searchApi,
        _isOnline = isOnline,
        _tenantId = tenantId,
        _cacheSearch = cacheSearch,
        _cacheWrite = cacheWrite;

  /// Minimum query length before any search runs.
  static const int minQueryLength = 2;

  Future<List<StudentOption>> search(String query) async {
    final q = query.trim();
    if (q.length < minQueryLength) return const [];
    if (_isOnline()) {
      final requestTenant = _tenantId();
      try {
        final options = parseStudentList(await _searchApi(q));
        if (_tenantId() != requestTenant) return const [];
        await _writeCacheSafe(requestTenant, options);
        if (_tenantId() != requestTenant) return const [];
        return options;
      } catch (e) {
        debugPrint('[StudentLookup] API search failed, using cache: $e');
      }
    }
    return _searchCacheSafe(q.toLowerCase());
  }

  Future<void> _writeCacheSafe(
    String? tenantId,
    List<StudentOption> options,
  ) async {
    if (tenantId == null || tenantId.isEmpty || options.isEmpty) return;
    try {
      await _cacheWrite(tenantId, options);
    } catch (e) {
      debugPrint('[StudentLookup] cache write failed: $e');
    }
  }

  Future<List<StudentOption>> _searchCacheSafe(String lowerQuery) async {
    final tenantId = _tenantId();
    if (tenantId == null || tenantId.isEmpty) return const [];
    try {
      return await _cacheSearch(tenantId, lowerQuery);
    } catch (e) {
      debugPrint('[StudentLookup] cache search failed: $e');
      return const [];
    }
  }

  /// Parses the GET /students envelope `{success, data: [...]}` (or a bare
  /// list) into options, dropping rows without a UUID id.
  static List<StudentOption> parseStudentList(dynamic body) {
    final list = body is List
        ? body
        : (body is Map && body['data'] is List
            ? body['data'] as List
            : const <dynamic>[]);
    final options = <StudentOption>[];
    for (final row in list) {
      if (row is! Map<String, dynamic>) continue;
      final option = StudentOption.fromJson(row);
      if (option != null) options.add(option);
    }
    return options;
  }
}

/// Production wiring: API search + Drift-backed offline cache.
final studentLookupProvider = Provider<StudentLookupService>((ref) {
  StudentsDao dao() => ref.read(appDatabaseProvider).studentsDao;
  return StudentLookupService.withDeps(
    searchApi: (query) async {
      final response = await ref.read(apiClientProvider).get<dynamic>(
        '/students',
        queryParameters: {'search': query, 'limit': 20},
      );
      return response.data;
    },
    isOnline: () => ref.read(isOnlineProvider),
    tenantId: () => ref.read(authProvider).tenantId,
    cacheSearch: (tenantId, lowerQuery) async {
      final rows = await dao().getAllForTenant(tenantId);
      final matches = <StudentOption>[];
      for (final row in rows) {
        try {
          final decoded = jsonDecode(row.data) as Map<String, dynamic>;
          final option = StudentOption.fromJson(decoded);
          if (option != null && option.matches(lowerQuery)) {
            matches.add(option);
            if (matches.length >= 20) break;
          }
        } catch (_) {
          // Skip unreadable cache rows rather than failing the search.
        }
      }
      return matches;
    },
    cacheWrite: (tenantId, students) => dao().upsertFromApi([
      for (final s in students)
        CachedStudentsCompanion(
          id: Value(s.id),
          data: Value(jsonEncode(s.toJson())),
          tenantId: Value(tenantId),
          syncedAt: Value(DateTime.now().toUtc()),
        ),
    ]),
  );
});
