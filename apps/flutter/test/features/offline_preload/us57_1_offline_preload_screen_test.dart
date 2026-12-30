// US-57.1: preload one named, authorized dataset. Unavailable and stale
// datasets are labelled with their reason and never complete; an unadmitted
// journey cannot preload; a complete descriptor shows freshness and the
// device-loss boundary. Written, not run (owner order 2026-11-10).
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/offline_profile_gate.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/features/offline_preload/data/offline_preload_repository.dart';
import 'package:brightpath/features/offline_preload/providers/offline_preload_providers.dart';
import 'package:brightpath/features/offline_preload/screens/offline_preload_screen.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/pull/pull_fakes.dart';

final t0 = DateTime.now().toUtc().subtract(const Duration(minutes: 30));

class Harness {
  Harness({required this.enabled, required this.answer, PullPartition? p})
      : p = p ?? partition() {
    fence.activate(this.p);
  }
  final bool enabled;
  final Future<Response<dynamic>> Function(String path) answer;
  final PullPartition p;
  final w = FakeWorld();
  final fence = PartitionFence();
  int calls = 0;

  OfflinePreloadRepository repo() => OfflinePreloadRepository(
        get: (path, {queryParameters}) {
          calls++;
          return answer(path);
        },
        descriptors: FakeDescriptors(w),
        leases: LeaseHolder(
          store: FakeDescriptors(w),
          fence: fence,
          profileEnabled: enabled,
          post: (path, {data, options}) async => throw offline(path),
        ),
        transactions: w,
        sink: FakeSink(w),
        fence: fence,
        profileEnabled: enabled,
      );

  Widget app() => ProviderScope(
        overrides: [
          offlineProfileGateProvider.overrideWithValue(enabled),
          isOnlineProvider.overrideWithValue(true),
          activePreloadPartitionProvider.overrideWithValue(p),
          partitionFenceProvider.overrideWithValue(fence),
          partitionFenceSyncProvider.overrideWith((ref) async => p),
          offlinePreloadRepositoryProvider.overrideWithValue(repo()),
        ],
        child: const MaterialApp(home: OfflinePreloadScreen()),
      );
}

Map<String, dynamic> page(Map<String, dynamic> dataset) => {
      'success': true,
      'data': {
        'dataset': dataset,
        'page': 1,
        'collections': {
          'students': <Object>[],
          'classes': <Object>[],
          'subjects': <Object>[],
        },
        'next_cursor': null,
      },
    };

void main() {
  testWidgets('disabled profile refuses preload and shows UNAVAILABLE',
      (tester) async {
    final h = Harness(enabled: false, answer: (p) async => ok(null, p));
    await tester.pumpWidget(h.app());
    await tester.pumpAndSettle();
    expect(find.text('UNAVAILABLE'), findsOneWidget);
    expect(find.byKey(const Key('preload-refusal')), findsOneWidget);
    final button =
        tester.widget<FilledButton>(find.byKey(const Key('preload-button')));
    expect(button.onPressed, isNull);
    expect(h.calls, 0);
  });

  testWidgets('a revoked scope labels the dataset STALE with its reason',
      (tester) async {
    final h = Harness(
      enabled: true,
      answer: (p) async => throw refusal(p, 403, 'SYNC.PRELOAD.SCOPE_REVOKED', {
        'dataset': descriptorJson(
          status: 'STALE',
          completeness: 'NONE',
          reasons: ['SCOPE_REVOKED'],
          observedAt: t0,
        ),
      }),
    );
    await tester.pumpWidget(h.app());
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('preload-button')));
    await tester.pumpAndSettle();
    expect(find.text('STALE'), findsOneWidget);
    expect(find.text('Complete'), findsNothing);
    expect(find.byKey(const Key('dataset-device-loss-boundary')), findsNothing);
  });

  testWidgets('a complete descriptor shows freshness and device-loss boundary',
      (tester) async {
    final h = Harness(
      enabled: true,
      answer: (p) async => ok(
        page(
          descriptorJson(
            observedAt: t0,
            expiresAt: t0.add(const Duration(days: 1)),
          ),
        ),
        p,
      ),
    );
    await tester.pumpWidget(h.app());
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('preload-button')));
    await tester.pumpAndSettle();
    expect(find.text('Complete'), findsOneWidget);
    expect(find.byKey(const Key('dataset-observed-at')), findsOneWidget);
    expect(
      find.byKey(const Key('dataset-device-loss-boundary')),
      findsOneWidget,
    );
  });

  test('a dataset with no admitted journey cannot preload', () async {
    final h = Harness(
      enabled: true,
      answer: (p) async => ok(null, p),
      p: partition(dataset: 'arbitrary_table'),
    );
    expect(h.repo().activationRefusal(h.p), 'JOURNEY_NOT_ADMITTED');
    expect(await h.repo().preload(h.p), 'JOURNEY_NOT_ADMITTED');
    expect(h.calls, 0);
  });

  test('first run offline stays UNAVAILABLE and stores nothing', () async {
    final h = Harness(enabled: true, answer: (p) async => throw offline(p));
    expect(await h.repo().preload(h.p), 'FIRST_RUN_OFFLINE');
    final label = await h.repo().label(h.p, online: false);
    expect(label.reasons, ['FIRST_RUN_OFFLINE']);
    expect(h.w.datasets, isEmpty);
  });
}
