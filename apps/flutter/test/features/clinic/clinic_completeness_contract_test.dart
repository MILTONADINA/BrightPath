import 'dart:async';
import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/clinic/models/clinic_visit.dart';
import 'package:brightpath/features/clinic/data/clinic_api.dart';
import 'package:brightpath/features/clinic/data/clinic_visit_paged_loader.dart';
import 'package:brightpath/features/clinic/providers/clinic_providers.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_secure_storage.dart';

const _pageSize = 100;
const _calendarDay = '2026-08-12';
const _snapshotVersion =
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
final _tenantClock = TenantClock(
  'Africa/Nairobi',
  instant: () => DateTime.utc(2026, 8, 12, 12),
);

class _NurseAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'nurse-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-12T00:00:00Z',
        ),
        roles: ['nurse'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

class _PagedClinicClient extends ApiClient {
  _PagedClinicClient(
    this.pages, {
    this.error,
    this.pageTwoGate,
  }) : super(storage: FakeSecureStorage());

  final Map<int, dynamic> pages;
  final Object? error;
  final Completer<void>? pageTwoGate;
  final pageTwoRequested = Completer<void>();
  final List<Map<String, dynamic>?> queries = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    queries.add(queryParameters);
    if (error != null) throw error!;
    final page = queryParameters?['page'] as int? ?? 1;
    if (page == 2) {
      if (!pageTwoRequested.isCompleted) pageTwoRequested.complete();
      if (pageTwoGate != null) await pageTwoGate!.future;
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: pages[page] as T?,
    );
  }
}

Map<String, dynamic> _envelope(
  List<Map<String, dynamic>> data, {
  required int total,
  required int page,
  required bool hasMore,
}) =>
    {
      'success': true,
      'data': data,
      'meta': {
        'total': total,
        'page': page,
        'limit': _pageSize,
        'hasMore': hasMore,
        'snapshotVersion': _snapshotVersion,
      },
    };

Map<String, dynamic> _visitJson(
  String id,
  String complaint, {
  String date = '2026-08-12',
}) =>
    {
      'id': id,
      'student_id': 'student-$id',
      'complaint': complaint,
      'visit_date': date,
      'visit_time': '09:00:00',
      'created_at': '${date}T09:00:00.000Z',
    };

ClinicVisit _visit(
  String id,
  String complaint, {
  String date = '2026-08-12',
}) =>
    ClinicVisit.fromJson(_visitJson(id, complaint, date: date));

ProviderContainer _container(_PagedClinicClient client, AppDatabase db) {
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(client),
      clinicVisitsDaoProvider.overrideWithValue(db.clinicVisitsDao),
      syncQueueProvider.overrideWithValue(
        SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        ),
      ),
      authProvider.overrideWith(_NurseAuth.new),
      tenantClockProvider.overrideWithValue(_tenantClock),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

Future<void> _seed(AppDatabase db, List<ClinicVisit> visits) =>
    db.clinicVisitsDao.upsertAll([
      for (final visit in visits)
        CachedClinicVisitsCompanion.insert(
          id: visit.id,
          data: jsonEncode(visit.toJson()),
          tenantId: 'tenant-1',
          userId: 'nurse-1@no-organization',
          syncedAt: DateTime.utc(2026, 8, 12),
        ),
    ]);

Future<List<ClinicVisit>> _cached(ProviderContainer container) => container
    .read(clinicVisitHistoryCacheProvider)
    .read(tenantId: 'tenant-1', userId: 'nurse-1@no-organization');

void main() {
  late AppDatabase db;

  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() => db.close());

  test(
      '[R101 regression] more than one page is recovered and tagged older history survives',
      () async {
    await _seed(
      db,
      [_visit('beyond-page-one', 'cached tagged medical history')],
    );
    final firstPage = [
      for (var i = 0; i < _pageSize; i++)
        _visitJson('newest-$i', 'newest page-one visit $i'),
    ];
    final client = _PagedClinicClient({
      1: _envelope(firstPage, total: 101, page: 1, hasMore: true),
      2: _envelope(
        [_visitJson('beyond-page-one', 'server page-two medical history')],
        total: 101,
        page: 2,
        hasMore: false,
      ),
    });
    final container = _container(client, db);

    final visible = await container.read(clinicVisitsProvider.future);
    final cached = await _cached(container);

    expect(visible.length, greaterThan(_pageSize));
    expect(visible, hasLength(101));
    expect(
      visible.singleWhere((visit) => visit.id == 'beyond-page-one').complaint,
      'server page-two medical history',
    );
    expect(cached, hasLength(101));
    expect(
      cached.singleWhere((visit) => visit.id == 'beyond-page-one').complaint,
      'server page-two medical history',
    );
    expect(client.queries, hasLength(2));
    expect(client.queries[0], containsPair('page', 1));
    expect(client.queries[1], containsPair('page', 2));
    expect(client.queries[1], containsPair('limit', _pageSize));
  });

  test('[R101 I2] an in-flight partial page never changes durable history',
      () async {
    await _seed(
      db,
      [_visit('beyond-page-one', 'must survive the partial page')],
    );
    final gate = Completer<void>();
    addTearDown(() {
      if (!gate.isCompleted) gate.complete();
    });
    final client = _PagedClinicClient(
      {
        1: _envelope(
          [
            for (var i = 0; i < _pageSize; i++)
              _visitJson('newest-$i', 'partial page row $i'),
          ],
          total: 101,
          page: 1,
          hasMore: true,
        ),
        2: _envelope(
          [_visitJson('beyond-page-one', 'confirmed by final page')],
          total: 101,
          page: 2,
          hasMore: false,
        ),
      },
      pageTwoGate: gate,
    );
    final container = _container(client, db);

    final load = container.read(clinicVisitsProvider.future);
    await client.pageTwoRequested.future.timeout(const Duration(seconds: 2));
    try {
      final duringPartialPage = await _cached(container);
      expect(duringPartialPage, hasLength(1));
      expect(
        duringPartialPage
            .singleWhere((visit) => visit.id == 'beyond-page-one')
            .complaint,
        'must survive the partial page',
      );
    } finally {
      gate.complete();
    }

    final completed = await load;
    expect(completed, hasLength(101));
    expect(
      completed.singleWhere((visit) => visit.id == 'beyond-page-one').complaint,
      'confirmed by final page',
    );
  });

  test('[R101 preservation] complete refresh prunes a soft-deleted visit',
      () async {
    await _seed(db, [
      _visit('soft-deleted', 'must disappear'),
      _visit('retained', 'old retained payload'),
    ]);
    final client = _PagedClinicClient({
      1: _envelope(
        [
          _visitJson('retained', 'authoritative retained payload'),
          _visitJson('new-visit', 'authoritative new visit'),
        ],
        total: 2,
        page: 1,
        hasMore: false,
      ),
    });
    final container = _container(client, db);

    final visible = await container.read(clinicVisitsProvider.future);
    final cached = await _cached(container);

    expect(visible, hasLength(2));
    expect(cached, hasLength(2));
    expect(cached.map((visit) => visit.id).toSet(), {'retained', 'new-visit'});
    expect(cached.any((visit) => visit.id == 'soft-deleted'), isFalse);
    expect(
      cached.singleWhere((visit) => visit.id == 'retained').complaint,
      'authoritative retained payload',
    );
  });

  test(
      '[R101-5 overlap] stale broad pages preserve a later today refresh and still reconcile other dates',
      () async {
    const today = _calendarDay;
    await _seed(db, [
      _visit('today-overlap', 'cache-before-loads', date: today),
      _visit('yesterday-overlap', 'old yesterday cache', date: '2026-08-11'),
    ]);
    final pageTwoGate = Completer<void>();
    addTearDown(() {
      if (!pageTwoGate.isCompleted) pageTwoGate.complete();
    });
    final broadFirstPage = [
      _visitJson(
        'today-overlap',
        'broad-stale-early-page',
        date: today,
      ),
      for (var i = 1; i < _pageSize; i++)
        _visitJson(
          'broad-history-$i',
          'broad-history-tag-$i',
          date: '2026-08-10',
        ),
    ];
    final broadClient = _PagedClinicClient(
      {
        1: _envelope(
          broadFirstPage,
          total: 101,
          page: 1,
          hasMore: true,
        ),
        2: _envelope(
          [
            _visitJson(
              'yesterday-overlap',
              'broad-fresh-late-page',
              date: '2026-08-11',
            ),
          ],
          total: 101,
          page: 2,
          hasMore: false,
        ),
      },
      pageTwoGate: pageTwoGate,
    );
    final narrowClient = _PagedClinicClient({
      1: _envelope(
        [
          _visitJson(
            'today-overlap',
            'narrow-newer-today',
            date: today,
          ),
        ],
        total: 1,
        page: 1,
        hasMore: false,
      ),
    });
    final broadContainer = _container(broadClient, db);
    final narrowContainer = _container(narrowClient, db);

    final broadLoad = broadContainer.read(clinicVisitsProvider.future);
    await broadClient.pageTwoRequested.future.timeout(
      const Duration(seconds: 2),
    );
    final narrow = await narrowContainer.read(todayClinicVisitsProvider.future);
    expect(narrow, hasLength(1));
    expect(narrow.single.complaint, 'narrow-newer-today');
    pageTwoGate.complete();
    final broadVisible = await broadLoad;
    final cached = await _cached(broadContainer);

    expect(broadVisible, hasLength(101));
    expect(
      broadVisible
          .singleWhere((visit) => visit.id == 'today-overlap')
          .complaint,
      'broad-stale-early-page',
    );
    expect(cached, hasLength(101));
    expect(
      cached.singleWhere((visit) => visit.id == 'today-overlap').complaint,
      'narrow-newer-today',
    );
    expect(
      cached.singleWhere((visit) => visit.id == 'yesterday-overlap').complaint,
      'broad-fresh-late-page',
    );
    expect(
      cached.singleWhere((visit) => visit.id == 'broad-history-99').complaint,
      'broad-history-tag-99',
    );
  });

  test('[R101 preservation] failed refresh leaves tagged cache untouched',
      () async {
    await _seed(db, [
      _visit('cached-a', 'untouched headache'),
      _visit('cached-b', 'untouched fever', date: '2026-08-11'),
    ]);
    final client = _PagedClinicClient(
      const {},
      error: DioException(
        requestOptions: RequestOptions(path: '/clinic-visits'),
        type: DioExceptionType.connectionError,
        message: 'offline before page one',
      ),
    );
    final container = _container(client, db);

    final visible = await container.read(clinicVisitsProvider.future);
    final cached = await _cached(container);

    expect(visible, hasLength(2));
    expect(cached, hasLength(2));
    expect(cached.map((visit) => visit.id).toSet(), {'cached-a', 'cached-b'});
    expect(
      cached.singleWhere((visit) => visit.id == 'cached-a').complaint,
      'untouched headache',
    );
    expect(
      cached.singleWhere((visit) => visit.id == 'cached-b').complaint,
      'untouched fever',
    );
  });

  test('[R101 preservation] a complete single-page tenant returns every row',
      () async {
    final client = _PagedClinicClient({
      1: _envelope(
        [
          _visitJson('single-a', 'single-page headache'),
          _visitJson('single-b', 'single-page fever'),
        ],
        total: 2,
        page: 1,
        hasMore: false,
      ),
    });
    final container = _container(client, db);

    final visible = await container.read(clinicVisitsProvider.future);
    final cached = await _cached(container);

    expect(visible, hasLength(2));
    expect(visible.map((visit) => visit.id).toSet(), {'single-a', 'single-b'});
    expect(cached, hasLength(2));
    expect(cached.map((visit) => visit.complaint).toSet(), {
      'single-page headache',
      'single-page fever',
    });
  });

  test('[R101 preservation] authoritative empty history clears its scope',
      () async {
    await _seed(db, [_visit('removed-last-visit', 'must be cleared')]);
    final client = _PagedClinicClient({
      1: _envelope(const [], total: 0, page: 1, hasMore: false),
    });
    final container = _container(client, db);

    final visible = await container.read(clinicVisitsProvider.future);
    final cached = await _cached(container);

    expect(visible, hasLength(0));
    expect(cached, hasLength(0));
    expect(cached.any((visit) => visit.id == 'removed-last-visit'), isFalse);
  });

  test('all-time history refuses to materialise beyond its explicit ceiling',
      () async {
    var applied = false;
    final client = _PagedClinicClient({
      1: _envelope(
        [
          _visitJson('first', 'first row'),
          _visitJson('second', 'row beyond ceiling'),
        ],
        total: 2,
        page: 1,
        hasMore: false,
      ),
    });

    await expectLater(
      loadClinicVisitPages(
        api: ClinicApi(client),
        applyRows: (_, {required responseIsPartialOrCapped}) async {
          applied = true;
        },
        maxRows: 1,
      ),
      throwsA(
        isA<ClinicVisitSnapshotTooLarge>().having(
          (error) => error.ceiling,
          'ceiling',
          1,
        ),
      ),
    );
    expect(applied, isFalse);
  });

  test('[R101 today] complete non-empty date scope prunes only that day',
      () async {
    const today = _calendarDay;
    await _seed(db, [
      _visit('deleted-today', 'must disappear', date: today),
      _visit('retained-today', 'old today payload', date: today),
      _visit('yesterday', 'must survive other date', date: '2026-08-11'),
    ]);
    final client = _PagedClinicClient({
      1: _envelope(
        [
          _visitJson(
            'retained-today',
            'authoritative today payload',
            date: today,
          ),
        ],
        total: 1,
        page: 1,
        hasMore: false,
      ),
    });
    final container = _container(client, db);

    final visible = await container.read(todayClinicVisitsProvider.future);
    final cached = await _cached(container);

    expect(visible, hasLength(1));
    expect(visible.single.id, 'retained-today');
    expect(cached, hasLength(2));
    expect(cached.map((visit) => visit.id).toSet(), {
      'retained-today',
      'yesterday',
    });
    expect(cached.any((visit) => visit.id == 'deleted-today'), isFalse);
    expect(
      cached.singleWhere((visit) => visit.id == 'yesterday').complaint,
      'must survive other date',
    );
  });
}
