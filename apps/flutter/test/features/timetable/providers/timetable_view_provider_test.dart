// Exercises the PRODUCTION timetableFeedProvider over a fake backend after the
// switch to GET /timetables/current (FR-013): the role decides only the
// requested scope (school for administrative staff, mine otherwise), a
// parent-only account stays disabled, the offline copy is per user and school,
// and a superseded request never writes into another account's scope.

import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_loader.dart';
import 'package:brightpath/features/timetable/providers/timetable_view_provider.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../current_view_fakes.dart';

class _FakeAuth extends AuthNotifier {
  _FakeAuth({required this.roles, this.userId, this.organizationId});
  final List<String> roles;
  final String? userId;
  final String? organizationId;

  @override
  AuthState build() => _state(userId, organizationId);

  AuthState _state(String? user, String? organization) => AuthState(
    status: AuthStatus.authenticated,
    roles: roles,
    tenantId: 'tenant-1',
    organizationId: organization,
    tenantTimezone: 'Africa/Nairobi',
    user: user == null
        ? null
        : User(
            id: user,
            appMetadata: const {},
            userMetadata: const {},
            aud: 'authenticated',
            createdAt: '2026-01-01T00:00:00Z',
          ),
  );

  void replaceUser(String id) => state = _state(id, state.organizationId);

  void replaceOrganization(String id) => state = _state(state.user?.id, id);
}

/// Holds the first request until released, to race an account replacement.
class _DelayedApi extends CurrentViewApi {
  _DelayedApi()
    : super([
        currentViewBody(slots: [currentSlot(2)]),
      ]);

  final firstStarted = Completer<void>();
  final releaseFirst = Completer<void>();
  var _calls = 0;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (_calls++ > 0) {
      return super.get<T>(path, queryParameters: queryParameters);
    }
    firstStarted.complete();
    await releaseFirst.future;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: currentViewBody(slots: [currentSlot(1)]) as T,
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  ProviderContainer container(
    ApiClient api, {
    List<String> roles = const ['teacher'],
    String? userId = 'u1',
    String? organizationId,
  }) {
    final c = ProviderContainer(
      retry: (_, __) => null,
      overrides: [
        apiClientProvider.overrideWithValue(api),
        authProvider.overrideWith(
          () => _FakeAuth(
            roles: roles,
            userId: userId,
            organizationId: organizationId,
          ),
        ),
        appDatabaseProvider.overrideWithValue(db),
      ],
    );
    addTearDown(c.dispose);
    final sub = c.listen(timetableFeedProvider, (_, __) {});
    addTearDown(sub.close);
    return c;
  }

  group('timetableFeedProvider on GET /timetables/current', () {
    final scopes = <List<String>, String>{
      ['teacher']: 'mine',
      ['class_teacher']: 'mine',
      ['student']: 'mine',
      ['admin']: 'school',
      ['principal']: 'school',
      ['deputy_academics']: 'school',
      ['director_of_studies']: 'school',
      ['teacher', 'admin']: 'school',
    };
    scopes.forEach((roles, scope) {
      test('$roles requests scope=$scope', () async {
        final api = CurrentViewApi([currentViewBody()]);
        await container(api, roles: roles).read(timetableFeedProvider.future);
        expect(api.paths, [timetableCurrentPath]);
        expect(api.queries.single['scope'], scope);
      });
    });

    test('a parent-only account sends no request', () async {
      final api = CurrentViewApi(const []);
      final feed = await container(
        api,
        roles: const ['parent'],
      ).read(timetableFeedProvider.future);
      expect(api.paths, isEmpty);
      expect(feed.status, TimetableFeedStatus.unavailable);
    });

    test(
      'offline fallback carries the observation time beside the rows',
      () async {
        await container(CurrentViewApi([currentViewBody()]))
            .read(timetableFeedProvider.future);
        final feed = await container(CurrentViewApi([currentViewOffline()]))
            .read(timetableFeedProvider.future);
        expect(feed.rows.single['id'], 'version-7:1');
        expect(feed.isFromCache, isTrue);
        expect(feed.observedAt, isNotNull);
      },
    );

    test('an authoritative empty view remains available offline', () async {
      await container(CurrentViewApi([currentViewBody(slots: const [])]))
          .read(timetableFeedProvider.future);
      final feed = await container(CurrentViewApi([currentViewOffline()]))
          .read(timetableFeedProvider.future);
      expect(feed.rows, isEmpty);
      expect(feed.isFromCache, isTrue);
      expect(feed.status, TimetableFeedStatus.current);
    });

    test('offline with nothing cached surfaces the error', () async {
      await expectLater(
        container(CurrentViewApi([currentViewOffline()]))
            .read(timetableFeedProvider.future),
        throwsA(isA<DioException>()),
      );
    });

    test(
      'a superseded request cannot write after account replacement',
      () async {
        final api = _DelayedApi();
        final c = container(api, userId: 'user-a');
        final stale = c.read(timetableFeedProvider.future);
        await api.firstStarted.future;
        (c.read(authProvider.notifier) as _FakeAuth).replaceUser('user-b');
        final current = await c.read(timetableFeedProvider.future);
        expect(current.rows.single['slot_no'], 2);
        api.releaseFirst.complete();
        await stale;
        final aCache = await readCachedTimetable(
          db.timetableDao,
          'tenant-1',
          feedScope: 'user-a:no-organization:teacher',
        );
        expect(aCache.rows, isEmpty);
      },
    );

    test('a same-tenant school transfer cannot reuse the old copy', () async {
      final c = container(
        CurrentViewApi([currentViewBody(), currentViewOffline()]),
        organizationId: 'school-a',
      );
      expect((await c.read(timetableFeedProvider.future)).rows, hasLength(1));
      (c.read(authProvider.notifier) as _FakeAuth).replaceOrganization(
        'school-b',
      );
      await expectLater(
        c.read(timetableFeedProvider.future),
        throwsA(isA<DioException>()),
      );
      final schoolB = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'u1:school-b:teacher',
      );
      expect(schoolB.rows, isEmpty);
    });
  });
}
