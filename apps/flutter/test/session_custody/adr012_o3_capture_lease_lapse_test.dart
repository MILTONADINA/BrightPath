// ADR-012 O3 / F12 — offline capture lease at the derived one-hour length.
//
// The lease length is the NestJS profile value (backend
// `native-capture-lease.profile.ts`: one hour, the access-token lifetime, O2).
// The device spends the server-issued budget only; these tests drive a fake
// wall clock and a fake monotonic clock through the real IntentCaptureLease
// and its persisted custody, so every assertion is on the production code path.
//
// Falsifiers covered (ADR-012 F12, section 6):
//   * within the lease, capture is admitted;
//   * at lapse, capture is refused with LEASE_EXPIRED and stays refused, also
//     after a restart over the same persisted custody (no time bought back);
//   * a fresh live bind restores capture (revalidation);
//   * a clock moved backwards does not extend the lease.
library;

import 'package:brightpath/core/offline/intent/intent_capture_lease.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart'
    show MonotonicClock;
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/intent/intent_test_support.dart';

const _oneHour = Duration(hours: 1);
const _generation = 'gen-A';

/// Fake clocks. Wall time and monotonic time advance together unless a test
/// moves the wall clock on its own (a user-set or reset device clock).
class _FakeClock {
  _FakeClock(this.wall);

  DateTime wall;
  Duration mono = Duration.zero;

  void advance(Duration by) {
    wall = wall.add(by);
    mono += by;
  }

  DateTime get wallNow => wall;
}

class _FakeMonotonic implements MonotonicClock {
  _FakeMonotonic(this._clock);
  final _FakeClock _clock;
  @override
  Duration elapsed() => _clock.mono;
}

final _bindAt = DateTime.utc(2026, 11, 30, 8);

IntentCaptureLease _lease(_FakeClock clock, CaptureLeaseStore store) =>
    IntentCaptureLease(
      store: store,
      monotonic: _FakeMonotonic(clock),
      wallClock: () => clock.wallNow,
    );

/// Records a live bind's lease: active, [_oneHour] long from [at].
Future<void> _observeBind(
  IntentCaptureLease lease, {
  required DateTime at,
}) =>
    lease.observe(
      partition: partitionA,
      generation: _generation,
      lease: LeaseSummary(
        leaseId: 'lease-${at.millisecondsSinceEpoch}',
        state: LeaseState.active,
        issuedAt: at,
        expiresAt: at.add(_oneHour),
        token: null,
      ),
      serverObservedAt: at,
    );

void main() {
  test(
      'ADR-012 O3 F12: within the one-hour lease, offline capture is admitted',
      () async {
    final clock = _FakeClock(_bindAt);
    final store = MemoryCaptureLeaseStore();
    final lease = _lease(clock, store);
    await _observeBind(lease, at: _bindAt);

    // Cold evaluation, then a capture 30 and then 59 minutes into the lease.
    expect(await lease.charge(partitionA, _generation), isNull);
    clock.advance(const Duration(minutes: 30));
    expect(await lease.charge(partitionA, _generation), isNull);
    clock.advance(const Duration(minutes: 29));
    expect(await lease.charge(partitionA, _generation), isNull);
  });

  test(
      'ADR-012 O3 F12: at lapse (60 min) capture is refused as LEASE_EXPIRED and stays refused',
      () async {
    final clock = _FakeClock(_bindAt);
    final store = MemoryCaptureLeaseStore();
    final lease = _lease(clock, store);
    await _observeBind(lease, at: _bindAt);
    expect(await lease.charge(partitionA, _generation), isNull);

    clock.advance(_oneHour);
    expect(await lease.charge(partitionA, _generation), 'LEASE_EXPIRED');

    // Still refused later, and a restart over the same custody does not
    // buy the time back.
    clock.advance(const Duration(minutes: 5));
    expect(await lease.charge(partitionA, _generation), 'LEASE_EXPIRED');
    final restarted = _lease(clock, store);
    expect(await restarted.charge(partitionA, _generation), 'LEASE_EXPIRED');
  });

  test(
      'ADR-012 O3 F12: a live revalidation after lapse restores capture',
      () async {
    final clock = _FakeClock(_bindAt);
    final store = MemoryCaptureLeaseStore();
    final lease = _lease(clock, store);
    await _observeBind(lease, at: _bindAt);
    clock.advance(_oneHour);
    expect(await lease.charge(partitionA, _generation), 'LEASE_EXPIRED');

    // Re-bind online: the server observes a new lease for the same principal.
    final rebindAt = clock.wallNow;
    await _observeBind(lease, at: rebindAt);
    clock.advance(const Duration(minutes: 1));
    expect(await lease.charge(partitionA, _generation), isNull);
  });

  test(
      'ADR-012 O3 F12: a clock moved backwards locks the lease and never extends it',
      () async {
    final clock = _FakeClock(_bindAt);
    final store = MemoryCaptureLeaseStore();
    final lease = _lease(clock, store);
    await _observeBind(lease, at: _bindAt);
    clock.advance(const Duration(minutes: 40));
    expect(await lease.charge(partitionA, _generation), isNull);

    // The device clock is reset 35 minutes into the past: rollback detected.
    clock.wall = clock.wall.subtract(const Duration(minutes: 35));
    expect(await lease.charge(partitionA, _generation), 'CLOCK_ROLLBACK');

    // Running forward again must not recover the lease: the lock holds, so
    // the wall clock cannot buy back the 35 minutes it lost.
    clock.advance(const Duration(minutes: 30));
    expect(await lease.charge(partitionA, _generation), 'CLOCK_ROLLBACK');
  });
}
