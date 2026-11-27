// test/core/offline/fr015_foreground_recovery_test.dart
//
// FR-015 (BP-OFFLINE-FOREGROUND-RECOVERY-001), feature 57: with background
// work disabled by battery or data saver and the process killed, foreground
// resume MUST still reconcile the queue on the named low-end network and
// device envelope; background execution MUST NOT be a correctness dependency.
//
// These cases drive the real foreground path (SyncService.processQueue, which
// drains the typed IntentDispatcher) over a file-backed Drift database that
// outlives the killed process. No WorkManager task, isolate or background
// flush runs in any case. The low-end device and network envelope itself is
// profile evidence measured on hardware, not something a unit test can show.
// Written, not run (owner order 2026-11-10).

import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/core/offline/intent/intent_retry_policy.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'intent/intent_test_support.dart';
import 'sync_service_test_helpers.dart';

/// The foreground resume of a fresh process: an initialised (empty) legacy
/// queue plus the typed intent dispatcher, exactly as syncServiceProvider
/// wires them, and nothing else.
Future<int> foregroundResume(Harness process) async {
  final legacy = SyncQueueManager(storage: FakeSecureStorage());
  await legacy.init();
  return SyncService(
    api: RecordingApiClient(),
    queue: legacy,
    intentDispatcher: process.dispatcher,
  ).processQueue();
}

Future<Map<String, IntentState>> statesOf(Harness h, List<String> ids) =>
    h.store.states(partitionA, ids);

void main() {
  group(
      'FR-015 foreground resume reconciles typed intents without background work',
      () {
    test(
      'FR-015 intents authored before the process is killed are sent on the next foreground resume',
      () async {
        final file = tempDbFile();

        // Process 1 authors two attendance intents, then is killed. Background
        // work is disabled, so nothing drains them in between.
        final killed = Harness(db: fileDb(file));
        final first = await killed.attendance(recordId: recordA);
        final second = await killed.attendance(recordId: recordB);
        expect(killed.transport.sentBatches, isEmpty);
        await killed.db.close();

        // Process 2: the user opens the app; only the foreground path runs.
        final resumed = Harness(db: fileDb(file));
        addTearDown(resumed.db.close);
        await foregroundResume(resumed);

        final sentIds = resumed.transport.sentBatches
            .expand((batch) => batch.map((wire) => wire['intent_id']))
            .toList();
        expect(sentIds, unorderedEquals([first.intentId, second.intentId]));
        final states =
            await statesOf(resumed, [first.intentId, second.intentId]);
        expect(states.values, everyElement(IntentState.committed));
        expect(await resumed.rowCount(), 2,
            reason: 'reconciled in place: no intent re-authored or dropped',);
      },
    );

    test(
      'FR-015 a send interrupted by process death is resolved by authenticated status on resume, not resent',
      () async {
        final file = tempDbFile();
        final killed = Harness(db: fileDb(file));
        final intent = await killed.attendance();
        // Claimed for sending, then the process dies before any reply.
        await killed.store.claimForSend(partitionA, [intent.intentId]);
        await killed.db.close();

        final resumed = Harness(
          db: fileDb(file),
          transport: FakeTransport(
            onStatus: (_) => const IntentStatusResolved(IntentState.committed),
          ),
        );
        addTearDown(resumed.db.close);
        await foregroundResume(resumed);

        expect(resumed.transport.statusAsked, [intent.intentId]);
        expect(resumed.transport.sentBatches, isEmpty,
            reason: 'a possibly-applied intent is never resent blindly',);
        expect(
          (await statesOf(resumed, [intent.intentId]))[intent.intentId],
          IntentState.committed,
        );
      },
    );

    test(
      'FR-015 an unreachable backend on resume keeps the intent with its identity for the next foreground trigger',
      () async {
        final file = tempDbFile();
        final killed = Harness(db: fileDb(file));
        final intent = await killed.attendance();
        await killed.db.close();

        final offline = Harness(
          db: fileDb(file),
          transport: FakeTransport(
            onBatch: (_) => const IntentBatchNotDelivered(),
          ),
        );
        await foregroundResume(offline);
        final kept = (await offline.store.load(partitionA)).intents.single;
        expect(kept.intentId, intent.intentId);
        expect(kept.state, IntentState.queued);
        await offline.db.close();

        // A later foreground trigger (connectivity back, app reopened).
        final online = Harness(db: fileDb(file));
        addTearDown(online.db.close);
        // The next trigger comes after the connectivity back-off has passed.
        online.now = offline.now + IntentRetryPolicy.connectivityDelayMs + 1;
        await foregroundResume(online);
        expect(
          online.transport.sentBatches.single.single['intent_id'],
          intent.intentId,
        );
        expect(
          (await statesOf(online, [intent.intentId]))[intent.intentId],
          IntentState.committed,
        );
      },
    );

    test(
      'FR-015 the production default (no approved profile) never sends on resume and keeps the intent',
      () async {
        final file = tempDbFile();
        final authoring = Harness(db: fileDb(file));
        final intent = await authoring.attendance();
        await authoring.db.close();

        final denied = Harness(
          db: fileDb(file),
          gate: const IntentReleaseGate.disabled(),
        );
        addTearDown(denied.db.close);
        await foregroundResume(denied);

        expect(denied.transport.sentBatches, isEmpty);
        expect(denied.transport.statusAsked, isEmpty);
        final kept = (await denied.store.load(partitionA)).intents.single;
        expect(kept.intentId, intent.intentId);
      },
    );

    test(
      'FR-015 a resume while signed out sends nothing and keeps the intent for its own principal',
      () async {
        final file = tempDbFile();
        final authoring = Harness(db: fileDb(file));
        final intent = await authoring.attendance();
        await authoring.db.close();

        final signedOut = Harness(db: fileDb(file));
        addTearDown(signedOut.db.close);
        signedOut.active = null;
        await foregroundResume(signedOut);

        expect(signedOut.transport.sentBatches, isEmpty);
        final kept = (await signedOut.store.load(partitionA)).intents.single;
        expect(kept.intentId, intent.intentId);
        expect(kept.state, IntentState.queued);
      },
    );
  });
}
