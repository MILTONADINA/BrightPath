// Shared fixtures for the feature-57 intent row tests (FR-007..FR-020,
// US-57.2). Not a test file itself.

import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/intent/intent_author.dart';
import 'package:brightpath/core/offline/intent/intent_capture_lease.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/core/offline/intent/intent_sealer.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:drift/native.dart';

const classA = '11111111-1111-4111-8111-111111111111';
const studentA = '22222222-2222-4222-8222-222222222222';
const studentB = '33333333-3333-4333-8333-333333333333';
const recordA = '44444444-4444-4444-8444-444444444444';
const recordB = '55555555-5555-4555-8555-555555555555';

final partitionA = IntentPartition.require(
  principalId: 'teacher-a',
  tenantId: 'tenant-1',
  schoolId: 'school-1',
);
final partitionB = IntentPartition.require(
  principalId: 'teacher-b',
  tenantId: 'tenant-1',
  schoolId: 'school-1',
);
final partitionOtherSchool = IntentPartition.require(
  principalId: 'teacher-a',
  tenantId: 'tenant-1',
  schoolId: 'school-2',
);

final gateAll = IntentReleaseGate.fromApprovedProfile(
  profileVersion: 1,
  admitted: IntentOperationId.values.toSet(),
);

/// A capture lease that admits every capture, for feature tests that model an
/// approved profile and are not about the lease. The real lease refuses
/// capture until a bind lease is observed; ADR-012 F12 tests cover that.
final class AdmittingCaptureLease extends IntentCaptureLease {
  AdmittingCaptureLease() : super(store: MemoryCaptureLeaseStore());

  @override
  Future<String?> charge(IntentPartition partition, String? generation) async =>
      null;
}

AppDatabase memoryDb() => AppDatabase(NativeDatabase.memory());

/// A file-backed database so a "restart" can reopen the same bytes.
File tempDbFile() =>
    File('${Directory.systemTemp.createTempSync('bp_intent_').path}/i.sqlite');

AppDatabase fileDb(File file) => AppDatabase(NativeDatabase(file));

Map<String, Object?> attendancePayload({String status = 'present'}) => {
      'class_id': classA,
      'date': '2026-11-12',
      'status': 'submitted',
      'entries': [
        {'student_id': studentA, 'status': status},
      ],
    };

/// Partition-bound reversible sealer for tests; [failing] models a lost or
/// unavailable key.
class FakeSealer implements IntentPayloadSealer {
  bool failing;
  FakeSealer({this.failing = false});

  String _tag(IntentPartition p) =>
      '${p.principalId}|${p.tenantId}|${p.schoolId}';

  @override
  Future<String> seal(
    IntentPartition partition,
    String canonicalRequest,
  ) async {
    if (failing) throw const IntentSealFailure('test key unavailable');
    return '${_tag(partition)}#${base64Encode(utf8.encode(canonicalRequest))}';
  }

  @override
  Future<String> open(IntentPartition partition, String sealedRequest) async {
    if (failing) throw const IntentSealFailure('test key unavailable');
    final prefix = '${_tag(partition)}#';
    if (!sealedRequest.startsWith(prefix)) {
      throw const IntentSealFailure('foreign partition');
    }
    return utf8.decode(base64Decode(sealedRequest.substring(prefix.length)));
  }
}

/// Scripted transport. Each batch reply is computed from the sent intents.
class FakeTransport implements IntentTransport {
  final List<List<Map<String, Object?>>> sentBatches = [];
  final List<IntentPartition> sentPartitions = [];
  final List<String> statusAsked = [];
  IntentBatchReply Function(List<OperationIntent> intents) onBatch;
  IntentStatusAnswer Function(String intentId) onStatus;

  FakeTransport({
    IntentBatchReply Function(List<OperationIntent>)? onBatch,
    IntentStatusAnswer Function(String)? onStatus,
  })  : onBatch = onBatch ?? committedReply,
        onStatus = onStatus ?? ((_) => const IntentStatusUnreadable());

  static IntentBatchReply committedReply(List<OperationIntent> intents) =>
      replyAll(intents, IntentState.committed);

  static IntentBatchReply replyAll(
    List<OperationIntent> intents,
    IntentState state, [
    String? code,
  ]) =>
      IntentBatchDelivered([
        for (final i in intents) IntentItemOutcome(i.intentId, state, code),
      ]);

  @override
  Future<IntentBatchReply> submitBatch(
    IntentPartition partition,
    List<OperationIntent> intents,
  ) async {
    sentPartitions.add(partition);
    sentBatches.add([for (final i in intents) i.toWire()]);
    return onBatch(intents);
  }

  @override
  Future<IntentStatusAnswer> status(
    IntentPartition partition,
    String intentId,
  ) async {
    statusAsked.add(intentId);
    return onStatus(intentId);
  }
}

class Harness {
  final AppDatabase db;
  final FakeSealer sealer;
  final IntentStore store;
  final IntentAuthor author;
  final FakeTransport transport;
  final IntentDispatcher dispatcher;
  IntentPartition? active;
  int now;

  Harness._(
    this.db,
    this.sealer,
    this.store,
    this.author,
    this.transport,
    this.dispatcher,
    this.active,
    this.now,
  );

  factory Harness({
    AppDatabase? db,
    IntentReleaseGate? gate,
    FakeTransport? transport,
    IntentPartition? active,
  }) {
    final database = db ?? memoryDb();
    final sealer = FakeSealer();
    final effectiveGate = gate ?? gateAll;
    late final Harness harness;
    final store = IntentStore(database, sealer, clock: () => harness.now);
    final fake = transport ?? FakeTransport();
    final dispatcher = IntentDispatcher(
      store: store,
      transport: fake,
      gate: effectiveGate,
      partition: () => harness.active,
      clock: () => harness.now,
    );
    harness = Harness._(
      database,
      sealer,
      store,
      IntentAuthor(store: store, gate: effectiveGate),
      fake,
      dispatcher,
      active ?? partitionA,
      1000000,
    );
    return harness;
  }

  Future<OperationIntent> attendance({
    IntentPartition? partition,
    String recordId = recordA,
    String status = 'present',
    List<String> dependencies = const [],
  }) =>
      author.author(
        partition: partition ?? partitionA,
        operationId: 'attendance_records.upsert',
        recordId: recordId,
        payload: attendancePayload(status: status),
        dependencies: dependencies,
      );

  Future<int> rowCount() async =>
      (await db.select(db.offlineIntents).get()).length;
}
