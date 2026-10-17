import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app_database.dart';

// ---------------------------------------------------------------------------
// Riverpod provider
// ---------------------------------------------------------------------------

/// Global provider for the single [AppDatabase] instance.
///
/// Usage:
/// ```dart
/// // In a Riverpod widget / provider:
/// final db = ref.watch(appDatabaseProvider);
/// final dao = db.attendanceDao;
/// ```
///
/// The database is opened lazily on first access and closed automatically
/// when the provider's container is disposed (e.g. on app teardown in tests).
///
/// To override in tests:
/// ```dart
/// final container = ProviderContainer(
///   overrides: [
///     appDatabaseProvider.overrideWith((_) => AppDatabase(
///       NativeDatabase.memory(),
///     )),
///   ],
/// );
/// ```
final appDatabaseProvider = Provider<AppDatabase>((ref) {
  // Database is opened synchronously via a background isolate.
  // The async [AppDatabase.open()] factory is the preferred path for
  // production use; this synchronous overload is kept here so that the
  // provider remains a plain Provider<AppDatabase> (not AsyncNotifier),
  // which simplifies all downstream consumers.
  //
  // Callers that need to await the first open can do so by initialising the
  // database during app startup (in main.dart) and passing the already-open
  // instance via an override:
  //
  //   final db = await AppDatabase.open();
  //   runApp(
  //     ProviderScope(
  //       overrides: [appDatabaseProvider.overrideWithValue(db)],
  //       child: const BrightPathApp(),
  //     ),
  //   );
  //
  // The placeholder instance below satisfies the type system for development;
  // replace it with the override pattern in production main.dart.
  throw UnimplementedError(
    'appDatabaseProvider must be overridden in ProviderScope. '
    'Open the database with AppDatabase.open() in main() and pass it via '
    'appDatabaseProvider.overrideWithValue(db).',
  );
});

/// Convenience provider that exposes the [AttendanceDao] directly so feature
/// providers do not have to drill through [appDatabaseProvider].
///
/// Example:
/// ```dart
/// final records = await ref.read(attendanceDaoProvider).getAllForTenant(tid);
/// ```
final attendanceDaoProvider = Provider((ref) {
  return ref.watch(appDatabaseProvider).attendanceDao;
});

/// Shared `/classes` cache used by attendance and teacher grade entry.
final classesDaoProvider = Provider((ref) {
  return ref.watch(appDatabaseProvider).classesDao;
});

/// Cached student records used by attendance rosters and clinic lookup.
final studentsDaoProvider = Provider((ref) {
  return ref.watch(appDatabaseProvider).studentsDao;
});

/// Per-account clinic history used by nurses when connectivity disappears.
final clinicVisitsDaoProvider = Provider((ref) {
  return ref.watch(appDatabaseProvider).clinicVisitsDao;
});

/// Cached grades used by the offline student, parent, and staff feeds.
final gradesDaoProvider = Provider((ref) {
  return ref.watch(appDatabaseProvider).gradesDao;
});

/// Convenience provider exposing the [TimetableDao] so the timetable feed can
/// cache its last-synced schedule for offline daily reference (CLAUDE.md rule 6).
final timetableDaoProvider = Provider((ref) {
  return ref.watch(appDatabaseProvider).timetableDao;
});
