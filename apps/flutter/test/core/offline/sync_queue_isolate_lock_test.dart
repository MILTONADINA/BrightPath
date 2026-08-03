import 'dart:async';
import 'dart:isolate';
import 'dart:ui' show IsolateNameServer;

import 'package:brightpath/core/offline/sync_queue_isolate_lock.dart';
import 'package:flutter_test/flutter_test.dart';

String _uniqueLockName(String suffix) => 'brightpath.sync-queue.test.$suffix.'
    '${Isolate.current.hashCode}.${DateTime.now().microsecondsSinceEpoch}';

Future<void> _remoteContender(List<Object?> arguments) async {
  final events = arguments[0] as SendPort;
  final lockName = arguments[1] as String;
  final commands = ReceivePort();

  SyncQueueIsolateLease? lease;
  try {
    final acquisition = SyncQueueIsolateLock.forTesting(
      lockName: lockName,
      acquisitionAttemptTimeout: const Duration(seconds: 5),
      maxAcquireAttempts: 3,
    ).acquire();
    // Calling acquire sends the remote request before its first await. This
    // signal therefore cannot race ahead of the request itself.
    events.send(<Object?>['attempting', commands.sendPort]);
    lease = await acquisition;
    events.send('acquired');
    await commands.first;
    lease.release();
    events.send('released');
  } catch (error, stackTrace) {
    events.send(<Object?>['error', '$error', '$stackTrace']);
  } finally {
    lease?.release();
    commands.close();
  }
}

Future<void> _waitForQueuedRemote(SyncQueueIsolateLock lock) async {
  for (var check = 0; check < 400; check++) {
    if (lock.queuedWaiterCountForTesting == 1) return;
    await Future<void>.delayed(const Duration(milliseconds: 5));
  }
  throw StateError('Remote request was not queued by the local coordinator.');
}

Matcher _acquisitionFailure(String lockName, int attempts) =>
    isA<SyncQueueIsolateLockAcquisitionException>()
        .having((error) => error.lockName, 'lockName', lockName)
        .having((error) => error.attemptsMade, 'attemptsMade', attempts)
        .having(
          (error) => error.toString(),
          'message',
          allOf(contains(lockName), contains('$attempts')),
        );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('test teardown cannot dismantle the production coordinator', () {
    expect(
      SyncQueueIsolateLock().disposeOwnedCoordinatorForTesting,
      throwsStateError,
    );
  });

  testWidgets(
    'same-isolate callers use one queue without port delivery',
    (tester) async {
      final lockName = _uniqueLockName('local');
      final firstLock = SyncQueueIsolateLock.forTesting(
        lockName: lockName,
        acquisitionAttemptTimeout: const Duration(seconds: 1),
        maxAcquireAttempts: 2,
      );
      final secondLock = SyncQueueIsolateLock.forTesting(
        lockName: lockName,
        acquisitionAttemptTimeout: const Duration(seconds: 1),
        maxAcquireAttempts: 2,
      );
      final firstLease = await firstLock.acquire();
      SyncQueueIsolateLease? secondLease;
      var secondGranted = false;
      final secondAcquisition = secondLock.acquire().then((lease) {
        secondLease = lease;
        secondGranted = true;
        return lease;
      });

      try {
        await tester.pump();
        expect(secondGranted, isFalse);

        firstLease.release();
        await tester.pump();
        secondLease = await secondAcquisition;
        expect(secondGranted, isTrue);
      } finally {
        firstLease.release();
        secondLease?.release();
        firstLock.disposeOwnedCoordinatorForTesting();
      }
    },
  );

  test(
    'local contention also exhausts the bounded attempt count',
    () async {
      final lockName = _uniqueLockName('local-timeout');
      final ownerLock = SyncQueueIsolateLock.forTesting(
        lockName: lockName,
        acquisitionAttemptTimeout: const Duration(milliseconds: 5),
        maxAcquireAttempts: 2,
      );
      final contenderLock = SyncQueueIsolateLock.forTesting(
        lockName: lockName,
        acquisitionAttemptTimeout: const Duration(milliseconds: 5),
        maxAcquireAttempts: 2,
      );
      final owner = await ownerLock.acquire();
      SyncQueueIsolateLease? laterLease;

      try {
        await expectLater(
          contenderLock.acquire(),
          throwsA(_acquisitionFailure(lockName, 2)),
        );
        expect(ownerLock.queuedWaiterCountForTesting, 0);

        owner.release();
        laterLease = await contenderLock.acquire();
      } finally {
        owner.release();
        laterLease?.release();
        ownerLock.disposeOwnedCoordinatorForTesting();
      }
    },
  );

  test(
    'local owner excludes a remote-isolate contender',
    () async {
      final lockName = _uniqueLockName('remote');
      final localLock = SyncQueueIsolateLock.forTesting(
        lockName: lockName,
        acquisitionAttemptTimeout: const Duration(seconds: 5),
        maxAcquireAttempts: 3,
      );
      final localLease = await localLock.acquire();
      final events = ReceivePort();
      final iterator = StreamIterator<dynamic>(events);
      Isolate? contender;

      try {
        contender = await Isolate.spawn<List<Object?>>(
          _remoteContender,
          <Object?>[events.sendPort, lockName],
        );
        expect(
          await iterator.moveNext().timeout(const Duration(seconds: 2)),
          isTrue,
        );
        final started = iterator.current as List<Object?>;
        expect(started.first, 'attempting');
        final commands = started[1] as SendPort;

        await _waitForQueuedRemote(localLock);
        expect(localLock.queuedWaiterCountForTesting, 1);

        localLease.release();
        expect(
          await iterator.moveNext().timeout(const Duration(seconds: 2)),
          isTrue,
        );
        expect(iterator.current, 'acquired');

        commands.send('release');
        expect(
          await iterator.moveNext().timeout(const Duration(seconds: 2)),
          isTrue,
        );
        expect(iterator.current, 'released');
      } finally {
        localLease.release();
        localLock.disposeOwnedCoordinatorForTesting();
        await iterator.cancel();
        contender?.kill(priority: Isolate.immediate);
      }
    },
  );

  test('retirement drains active and already-queued leases before removal',
      () async {
    final lockName = _uniqueLockName('retirement');
    final firstLock = SyncQueueIsolateLock.forTesting(
      lockName: lockName,
      acquisitionAttemptTimeout: const Duration(seconds: 1),
      maxAcquireAttempts: 2,
    );
    final secondLock = SyncQueueIsolateLock.forTesting(
      lockName: lockName,
      acquisitionAttemptTimeout: const Duration(seconds: 1),
      maxAcquireAttempts: 2,
    );
    final lateLock = SyncQueueIsolateLock.forTesting(
      lockName: lockName,
      acquisitionAttemptTimeout: const Duration(milliseconds: 5),
      maxAcquireAttempts: 1,
    );
    final firstLease = await firstLock.acquire();
    SyncQueueIsolateLease? secondLease;
    final secondAcquisition = secondLock.acquire().then((lease) {
      secondLease = lease;
      return lease;
    });
    expect(firstLock.queuedWaiterCountForTesting, 1);
    var retired = false;
    final retirement = firstLock
        .retireOwnedCoordinatorForTesting()
        .whenComplete(() => retired = true);

    try {
      await Future<void>.delayed(Duration.zero);
      expect(retired, isFalse);
      expect(IsolateNameServer.lookupPortByName(lockName), isNotNull);
      await expectLater(
        lateLock.acquire(),
        throwsA(_acquisitionFailure(lockName, 1)),
      );
      expect(firstLock.queuedWaiterCountForTesting, 1);

      firstLease.release();
      secondLease = await secondAcquisition;
      await Future<void>.delayed(Duration.zero);
      expect(retired, isFalse, reason: 'the queued lease is now the owner');

      secondLease?.release();
      await retirement.timeout(const Duration(seconds: 1));
      expect(IsolateNameServer.lookupPortByName(lockName), isNull);

      final replacement = await secondLock.acquire();
      replacement.release();
    } finally {
      firstLease.release();
      try {
        secondLease ??=
            await secondAcquisition.timeout(const Duration(seconds: 1));
      } catch (_) {
        // A preceding assertion should not leave the test coordinator alive.
      }
      secondLease?.release();
      await retirement.timeout(const Duration(seconds: 1));
      secondLock.disposeOwnedCoordinatorForTesting();
    }
  });

  test(
    'unresponsive coordinator throws after the bounded attempt count',
    () async {
      final lockName = _uniqueLockName('unresponsive');
      var acquireCount = 0;
      var cancelCount = 0;
      final messagesObserved = Completer<void>();
      final blackHole = RawReceivePort((dynamic message) {
        if (message is! List || message.isEmpty) return;
        if (message.first == 'acquire') acquireCount++;
        if (message.first == 'cancel') cancelCount++;
        if (acquireCount == 2 &&
            cancelCount == 2 &&
            !messagesObserved.isCompleted) {
          messagesObserved.complete();
        }
      });
      blackHole.keepIsolateAlive = false;
      expect(
        IsolateNameServer.registerPortWithName(
          blackHole.sendPort,
          lockName,
        ),
        isTrue,
      );

      final lock = SyncQueueIsolateLock.forTesting(
        lockName: lockName,
        acquisitionAttemptTimeout: const Duration(milliseconds: 5),
        maxAcquireAttempts: 2,
      );
      try {
        await expectLater(
          lock.acquire(),
          throwsA(_acquisitionFailure(lockName, 2)),
        );
        await messagesObserved.future.timeout(const Duration(seconds: 1));
        expect(acquireCount, 2);
        expect(cancelCount, 2);
        expect(
          IsolateNameServer.lookupPortByName(lockName),
          blackHole.sendPort,
          reason: 'silence cannot prove that a registered actor is dead',
        );
      } finally {
        IsolateNameServer.removePortNameMapping(lockName);
        blackHole.close();
      }
    },
  );

  test(
    'acknowledged request without a grant is bounded too',
    () async {
      final lockName = _uniqueLockName('ack-only');
      var acquireCount = 0;
      var cancelCount = 0;
      final messagesObserved = Completer<void>();
      final ackOnly = RawReceivePort((dynamic message) {
        if (message is! List || message.isEmpty) return;
        if (message.first == 'acquire') {
          acquireCount++;
          if (message.length == 3 && message[2] is SendPort) {
            (message[2] as SendPort).send('ack');
          }
        }
        if (message.first == 'cancel') cancelCount++;
        if (acquireCount == 2 &&
            cancelCount == 2 &&
            !messagesObserved.isCompleted) {
          messagesObserved.complete();
        }
      });
      ackOnly.keepIsolateAlive = false;
      expect(
        IsolateNameServer.registerPortWithName(
          ackOnly.sendPort,
          lockName,
        ),
        isTrue,
      );

      final lock = SyncQueueIsolateLock.forTesting(
        lockName: lockName,
        acquisitionAttemptTimeout: const Duration(milliseconds: 100),
        maxAcquireAttempts: 2,
      );
      try {
        await expectLater(
          lock.acquire(),
          throwsA(_acquisitionFailure(lockName, 2)),
        );
        await messagesObserved.future.timeout(const Duration(seconds: 1));
        expect(acquireCount, 2);
        expect(cancelCount, 2);
        expect(
          IsolateNameServer.lookupPortByName(lockName),
          ackOnly.sendPort,
          reason: 'an acknowledgement without a grant is still a live actor',
        );
      } finally {
        IsolateNameServer.removePortNameMapping(lockName);
        ackOnly.close();
      }
    },
  );
}
