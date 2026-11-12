// FR-003 (BP-OFFLINE-PRELOAD-001): revocation or lease expiry locks cached
// content on the next authenticated observation; a restart or a stale wall
// clock never prolongs the server-issued lease; a tenant/school/profile switch
// never reveals the prior partition. Written, not run (owner order 2026-11-10).
import 'package:brightpath/core/offline/pull/authorization_lease.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'pull_fakes.dart';

final t0 = DateTime.utc(2026, 11, 1, 8);

LeaseCustody custody({Duration life = const Duration(hours: 8)}) =>
    LeaseCustody.observed(
      LeaseSummary(
        leaseId: 'l1',
        state: LeaseState.active,
        issuedAt: t0,
        expiresAt: t0.add(life),
        token: 't',
      ),
      t0,
      t0,
    );

void main() {
  test('a restart charges the cold cost and never resets consumption', () {
    var c = custody();
    final first = evaluateLease(c, t0.add(const Duration(hours: 1)), null);
    expect(first.admitted, isTrue);
    c = first.custody;
    // Restart with the wall clock set back to the observation instant.
    final second = evaluateLease(c, t0.add(const Duration(minutes: 59)), null);
    expect(second.custody.consumedMs, greaterThan(c.consumedMs));
  });

  test('a wall clock set back behind the last seen instant locks', () {
    final c = evaluateLease(custody(), t0.add(const Duration(hours: 2)), null)
        .custody;
    final d = evaluateLease(c, t0, null);
    expect(d.admitted, isFalse);
    expect(d.reason, reasonClockRollback);
  });

  test('a frozen wall clock still exhausts the lease by monotonic time', () {
    final c = custody(life: const Duration(hours: 1));
    LeaseDecision d = evaluateLease(c, t0, null);
    for (var i = 0; i < 10 && d.admitted; i++) {
      d = evaluateLease(d.custody, t0, const Duration(minutes: 10));
    }
    expect(d.admitted, isFalse);
    expect(d.reason, 'LEASE_EXPIRED');
  });

  test('a lease that is not ACTIVE never admits', () {
    final c = custody().renewed(
      const LeaseSummary(
        leaseId: 'l1',
        state: LeaseState.revoked,
        issuedAt: null,
        expiresAt: null,
        token: null,
      ),
    );
    expect(evaluateLease(c, t0, null).reason, 'LEASE_REVOKED');
  });

  test('renewal revocation observed online locks the partition', () async {
    final w = FakeWorld();
    final store = FakeDescriptors(w);
    final fence = PartitionFence();
    final p = partition();
    fence.activate(p);
    await store.write(
      p,
      DatasetDescriptor.tryParse(
        descriptorJson(
          observedAt: t0,
          expiresAt: t0.add(const Duration(hours: 8)),
        ),
      )!,
      custody(),
    );
    String? key;
    final holder = LeaseHolder(
      store: store,
      fence: fence,
      profileEnabled: true,
      monotonic: FakeMonotonic(),
      wallClock: () => t0.add(const Duration(minutes: 5)),
      newIntentId: () => '0f8fad5b-d9cb-469f-a165-70867728950e',
      post: (path, {data, options}) async {
        key = options?.headers?['Idempotency-Key'] as String?;
        throw refusal(path, 403, 'SYNC.LEASE.REVOKED');
      },
    );
    expect(await holder.renew(p), RenewOutcome.locked);
    expect(key, '0f8fad5b-d9cb-469f-a165-70867728950e');
    expect(await holder.admit(p), 'SYNC.LEASE.REVOKED');
  });

  test('an offline renewal changes nothing and keeps its intent', () async {
    final w = FakeWorld();
    final store = FakeDescriptors(w);
    final fence = PartitionFence()..activate(partition());
    await store.write(
      partition(),
      DatasetDescriptor.tryParse(
        descriptorJson(
          observedAt: t0,
          expiresAt: t0.add(const Duration(hours: 8)),
        ),
      )!,
      custody(),
    );
    var minted = 0;
    final holder = LeaseHolder(
      store: store,
      fence: fence,
      profileEnabled: true,
      newIntentId: () => 'intent-${minted++}',
      post: (path, {data, options}) async => throw offline(path),
    );
    expect(await holder.renew(partition()), RenewOutcome.offline);
    expect(await holder.renew(partition()), RenewOutcome.offline);
    expect(minted, 1);
    expect(
      w.datasets[partition().key]!.custody!.lease.expiresAt,
      t0.add(const Duration(hours: 8)),
    );
  });

  test('a principal switch purges; a school switch locks the old partition',
      () async {
    final w = FakeWorld();
    final fence = PartitionFence();
    final a1 = partition();
    final a2 = partition(school: 'school-2');
    final b1 = partition(principal: 'user-b');
    final d = DatasetDescriptor.tryParse(descriptorJson(observedAt: t0))!;
    final store = FakeDescriptors(w);
    final cps = FakeCheckpoints(w);
    final sink = FakeSink(w);
    Future<void> go(PullPartition next) => switchActivePartition(
          fence: fence,
          next: next,
          checkpoints: cps,
          descriptors: store,
          sink: sink,
          transactions: w,
        );
    await go(a1);
    await store.write(a1, d, null);
    await go(a2);
    expect(w.datasets[a1.key]!.lockReason, reasonPartitionFenced);
    await go(b1);
    expect(w.datasets.containsKey(a1.key), isFalse);
    expect(fence.isActive(a1), isFalse);
  });

  test('a profile disabled holder admits nothing', () async {
    final holder = LeaseHolder(
      store: FakeDescriptors(FakeWorld()),
      fence: PartitionFence()..activate(partition()),
      profileEnabled: false,
      post: (path, {data, Options? options}) async => ok(null, path),
    );
    expect(await holder.admit(partition()), reasonJourneyNotAdmitted);
    expect(await holder.renew(partition()), RenewOutcome.disabled);
  });
}
