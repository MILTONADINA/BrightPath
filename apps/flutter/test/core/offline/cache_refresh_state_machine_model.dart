import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/cache_refresh_contract.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/attendance/data/attendance_snapshot_cache.dart';
import 'package:brightpath/features/attendance/data/attendance_pending_overlay.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/features/clinic/data/clinic_visit_history_cache.dart';
import 'package:brightpath/features/clinic/models/clinic_visit.dart';
import 'package:brightpath/features/clinic/providers/clinic_providers.dart';
import 'package:brightpath/features/messaging/data/message_history_cache.dart';
import 'package:brightpath/features/messaging/data/message_history_metadata.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/conversation_messages_controller.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState, Headers;

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

const stateMachineTenant = 'state-machine-tenant';
const stateMachineUser = 'state-machine-user';
const stateMachineClinicCacheUser = '$stateMachineUser@no-organization';
const stateMachineConversation = 'state-machine-conversation';
const stateMachineAttendanceA = 'aaaaaaaa-1111-4111-8111-111111111111';
const stateMachineAttendanceB = 'bbbbbbbb-2222-4222-8222-222222222222';
const stateMachineAttendanceClass = '30000000-0000-4000-8000-000000000003';
const stateMachineAttendanceRecord = '40000000-0000-4000-8000-000000000004';

final _stateMachineClock = TenantClock(
  'Africa/Nairobi',
  instant: () => DateTime.utc(2026, 8, 13, 12),
);

String _stateMachineDay([int offset = 0]) {
  final date = _stateMachineClock.now.add(Duration(days: offset));
  return '${date.year.toString().padLeft(4, '0')}-'
      '${date.month.toString().padLeft(2, '0')}-'
      '${date.day.toString().padLeft(2, '0')}';
}

enum CacheOperationKind {
  serverInsert,
  serverSoftDelete,
  serverHardTruncateToCap,
  beginLoad,
  completeLoad,
  disposeLoad,
  realtimeInsert,
  sendMessage,
  goOffline,
  goOnline,
  readOfflineView,
  appRestart,
  localAttendanceSave,
}

class CacheOperation {
  const CacheOperation(this.kind, this.detail);

  final CacheOperationKind kind;
  final String detail;

  @override
  String toString() => '${kind.name}($detail)';
}

class CachePropertyFailure implements Exception {
  const CachePropertyFailure({
    required this.property,
    required this.seed,
    required this.operations,
    required this.details,
  });

  final String property;
  final int seed;
  final List<CacheOperation> operations;
  final String details;

  @override
  String toString() => 'seed=$seed property=$property details=$details\n'
      'operations=${operations.join(' -> ')}';
}

Never _fail(
  String property,
  int seed,
  List<CacheOperation> operations,
  String details,
) {
  throw CachePropertyFailure(
    property: property,
    seed: seed,
    operations: List.unmodifiable(operations),
    details: details,
  );
}

Future<void> runPropertyTrace(
  int seed,
  Future<void> Function(List<CacheOperation> trace) body,
) async {
  final trace = <CacheOperation>[];
  try {
    await body(trace);
  } on CachePropertyFailure catch (failure) {
    // ignore: avoid_print
    print('CACHE_STATE_MACHINE_COUNTEREXAMPLE\n$failure');
    rethrow;
  }
}

class _NurseAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: stateMachineUser,
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-13T00:00:00Z',
        ),
        roles: ['nurse'],
        tenantId: stateMachineTenant,
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

class ControlledClinicClient extends ApiClient {
  ControlledClinicClient() : super(storage: FakeSecureStorage());

  final Completer<dynamic> response = Completer<dynamic>();
  final Completer<void> requested = Completer<void>();
  Map<String, dynamic>? query;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    query = queryParameters;
    if (!requested.isCompleted) requested.complete();
    final body = await response.future;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T?,
    );
  }
}

Map<String, dynamic> clinicEnvelope(List<ClinicVisit> rows) => {
      'success': true,
      'data': rows.map((visit) => visit.toJson()).toList(),
      'meta': {
        'total': rows.length,
        'page': 1,
        'limit': 100,
        'hasMore': false,
      },
    };

ClinicVisit clinicVisit(
  String id, {
  required String date,
  String payload = 'payload',
}) =>
    ClinicVisit(
      id: id,
      studentId: 'student-$id',
      complaint: payload,
      visitDate: date,
      visitTime: '09:00:00',
      createdAt: '${date}T09:00:00.000Z',
    );

/// Riverpod 3 auto-retries a failed provider (200ms..6.4s backoff, 10
/// attempts) for any non-[Error] failure. That keeps `provider.future` pending
/// after an injected outage, so the state machine's autoDispose containers were
/// torn down mid-load and the step never settled. The model drives failures
/// explicitly, so the automatic retry is switched off.
Duration? _noRetry(int retryCount, Object error) => null;

ProviderContainer clinicContainer(
  ControlledClinicClient client,
  AppDatabase database,
) =>
    ProviderContainer(
      retry: _noRetry,
      overrides: [
        apiClientProvider.overrideWithValue(client),
        clinicVisitsDaoProvider.overrideWithValue(database.clinicVisitsDao),
        syncQueueProvider.overrideWithValue(
          SyncQueueManager(
            storage: FakeSecureStorage(),
            lock: InMemorySyncQueueLock(),
          ),
        ),
        authProvider.overrideWith(_NurseAuth.new),
        tenantClockProvider.overrideWithValue(_stateMachineClock),
      ],
    );

Future<void> seedClinicCache(
  AppDatabase database,
  Iterable<ClinicVisit> visits,
) =>
    database.clinicVisitsDao.upsertAll([
      for (final visit in visits)
        CachedClinicVisitsCompanion.insert(
          id: visit.id,
          data: jsonEncode(visit.toJson()),
          tenantId: stateMachineTenant,
          userId: stateMachineClinicCacheUser,
          syncedAt: DateTime.utc(2026, 8, 13),
        ),
    ]);

Future<List<ClinicVisit>> readClinicCache(ProviderContainer container) =>
    container.read(clinicVisitHistoryCacheProvider).read(
          tenantId: stateMachineTenant,
          userId: stateMachineClinicCacheUser,
        );

Future<void> proveD1(int seed) => runPropertyTrace(seed, (trace) async {
      final database = AppDatabase(NativeDatabase.memory());
      final client = ControlledClinicClient();
      final container = clinicContainer(client, database);
      try {
        final today = _stateMachineDay();
        await seedClinicCache(database, [
          clinicVisit('deleted', date: today),
          clinicVisit('retained', date: today, payload: 'stale'),
        ]);
        trace.add(
          const CacheOperation(
            CacheOperationKind.serverSoftDelete,
            'clinic:deleted',
          ),
        );
        final load = container.read(todayClinicVisitsProvider.future);
        trace.add(
          const CacheOperation(
            CacheOperationKind.beginLoad,
            'todayClinic',
          ),
        );
        await client.requested.future;
        client.response.complete(
          clinicEnvelope([
            clinicVisit('retained', date: today, payload: 'fresh'),
          ]),
        );
        trace.add(
          const CacheOperation(
            CacheOperationKind.completeLoad,
            'todayClinic:success:complete',
          ),
        );
        await load;
        final offline = await readClinicCache(container);
        trace.add(
          const CacheOperation(
            CacheOperationKind.readOfflineView,
            'todayClinic',
          ),
        );
        // P1 guards D1: a successful complete refresh cannot leave a
        // server-deleted row readable offline.
        if (offline.any((visit) => visit.id == 'deleted')) {
          _fail('P1', seed, trace, 'deleted clinic visit survived');
        }
      } finally {
        container.dispose();
        await database.close();
      }
    });

Future<void> proveD2(int seed) => runPropertyTrace(seed, (trace) async {
      final database = AppDatabase(NativeDatabase.memory());
      final broadClient = ControlledClinicClient();
      final todayClient = ControlledClinicClient();
      final broadContainer = clinicContainer(broadClient, database);
      final todayContainer = clinicContainer(todayClient, database);
      try {
        final today = _stateMachineDay();
        final yesterday = _stateMachineDay(-1);
        await seedClinicCache(database, [
          clinicVisit('yesterday', date: yesterday, payload: 'stale'),
        ]);
        final broad = broadContainer.read(clinicVisitsProvider.future);
        trace.add(
          const CacheOperation(
            CacheOperationKind.beginLoad,
            'allClinicHistory',
          ),
        );
        await broadClient.requested.future;
        final narrow = todayContainer.read(todayClinicVisitsProvider.future);
        trace.add(
          const CacheOperation(
            CacheOperationKind.beginLoad,
            'todayClinic',
          ),
        );
        await todayClient.requested.future;
        todayClient.response.complete(
          clinicEnvelope([
            clinicVisit('today', date: today, payload: 'narrow-newer-today'),
          ]),
        );
        trace.add(
          const CacheOperation(
            CacheOperationKind.completeLoad,
            'todayClinic:success:complete',
          ),
        );
        await narrow;
        final afterNarrow = await readClinicCache(todayContainer);
        trace.add(
          const CacheOperation(
            CacheOperationKind.readOfflineView,
            'todayClinic:covered-range',
          ),
        );
        if (!afterNarrow.any((visit) => visit.id == 'yesterday')) {
          _fail('P2', seed, trace, 'today refresh pruned other-day history');
        }
        broadClient.response.complete(
          clinicEnvelope([
            clinicVisit(
              'today',
              date: today,
              payload: 'broad-stale-early-page',
            ),
            clinicVisit(
              'yesterday',
              date: yesterday,
              payload: 'broad-fresh-late-page',
            ),
          ]),
        );
        trace.add(
          const CacheOperation(
            CacheOperationKind.completeLoad,
            'allClinicHistory:success:complete',
          ),
        );
        final visible = await broad;
        final offline = await readClinicCache(broadContainer);
        trace.add(
          const CacheOperation(
            CacheOperationKind.readOfflineView,
            'allClinicHistory',
          ),
        );
        final visibleById = {for (final visit in visible) visit.id: visit};
        final offlineById = {for (final visit in offline) visit.id: visit};
        // P4 guards D2: the broad response was captured before the narrow
        // refresh. Its non-overlapping row must land, but its stale today row
        // cannot overwrite the later-started narrow authority.
        if (visibleById['today']?.complaint != 'broad-stale-early-page' ||
            offlineById['today']?.complaint != 'narrow-newer-today' ||
            offlineById['yesterday']?.complaint != 'broad-fresh-late-page' ||
            offlineById.length != 2) {
          _fail(
            'P4',
            seed,
            trace,
            'overlapping clinic generations did not merge by covered range',
          );
        }
        // P2 also guards the round-B regression: narrow coverage cannot prune
        // a still-valid row outside that response.
        if (!offline.any((visit) => visit.id == 'yesterday')) {
          _fail('P2', seed, trace, 'other-day clinic row was lost');
        }
      } finally {
        broadContainer.dispose();
        todayContainer.dispose();
        await database.close();
      }
    });

Message message(String id, int ordinal, {String? clientMessageId}) => Message(
      id: id,
      conversationId: stateMachineConversation,
      sender: const MessageSender(id: 'other-user'),
      content: 'payload-$id',
      clientMessageId: clientMessageId,
      createdAt: DateTime.utc(2026, 8, 13).add(Duration(minutes: ordinal)),
    );

Map<String, dynamic> realtimeRecord(Message row) => {
      'id': row.id,
      'conversation_id': row.conversationId,
      'sender_id': row.sender.id,
      'content': row.content,
      'created_at': row.createdAt.toIso8601String(),
      if (row.clientMessageId != null) 'client_message_id': row.clientMessageId,
    };

class MemoryMessageHistory {
  final Map<String, Message> rows = {};
  bool available = false;
  int writes = 0;
  MessageHistoryMetadata metadata = const MessageHistoryMetadata();

  Future<CachedConversationHistory> read() async => CachedConversationHistory(
        messages: rows.values.toList()
          ..sort((a, b) => a.createdAt.compareTo(b.createdAt)),
        cachedAt: available ? DateTime.utc(2026, 8, 13) : null,
        metadata: metadata,
      );

  Future<void> store(
    Iterable<Message> messages, {
    required bool replace,
    MessageHistoryMetadata? metadata,
  }) async {
    if (replace) {
      await this.replace(messages);
    } else {
      await upsert(messages);
    }
    if (metadata != null) this.metadata = metadata;
  }

  Future<void> upsert(Iterable<Message> messages) async {
    available = true;
    writes++;
    for (final row in messages) {
      rows[row.id] = row;
    }
  }

  Future<void> replace(Iterable<Message> messages) async {
    available = true;
    writes++;
    rows
      ..clear()
      ..addEntries(messages.map((row) => MapEntry(row.id, row)));
  }
}

class _ControlledMessagesRepository implements MessagesRepository {
  final List<Completer<PaginatedMessages>> pending = [];
  final List<({String? after, int limit})> listCalls = [];
  bool offline = false;
  List<Message> serverRows = [];

  @override
  Future<PaginatedMessages> listMessages({
    required String conversationId,
    String? after,
    int limit = 50,
  }) {
    listCalls.add((after: after, limit: limit));
    if (offline) return Future.error(connectivityError());
    final completer = Completer<PaginatedMessages>();
    pending.add(completer);
    return completer.future;
  }

  @override
  Future<Message> sendMessage({
    required String conversationId,
    required String content,
    required String clientMessageId,
    String contentType = 'text',
    String? attachmentFileId,
    String? replyToId,
  }) async {
    final sent = message(
      'sent-${serverRows.length}',
      serverRows.length,
      clientMessageId: clientMessageId,
    );
    serverRows.add(sent);
    return sent;
  }

  @override
  Future<void> markAsRead({
    required String conversationId,
    required String lastReadMessageId,
  }) async {}

  @override
  Future<List<Conversation>> listConversations() =>
      Future.error(UnsupportedError('not used by state machine'));

  @override
  Future<CappedListResult<Conversation>> listConversationsPage() =>
      Future.error(UnsupportedError('not used by state machine'));

  @override
  Future<Conversation> getConversation(String conversationId) =>
      Future.error(UnsupportedError('not used by state machine'));

  @override
  Future<List<MessageRecipient>> availableRecipients() =>
      Future.error(UnsupportedError('not used by state machine'));

  @override
  Future<CappedListResult<MessageRecipient>> availableRecipientsPage() =>
      Future.error(UnsupportedError('not used by state machine'));

  @override
  Future<String> createConversation({
    required List<String> participantIds,
    String type = 'direct',
    String? name,
  }) =>
      Future.error(UnsupportedError('not used by state machine'));
}

const _proofBackfillRequestBudget = 4;
typedef _MessagePageCall = ({String? after, int limit});

/// A bounded server snapshot used by generated P6/P8 operations.
///
/// The production reconnect callback still owns pagination. This fake only
/// supplies lawful pages and records whether that caller exceeded its budget.
class _BoundedSnapshotMessagesRepository implements MessagesRepository {
  _BoundedSnapshotMessagesRepository({
    required Iterable<Message> snapshot,
    this.repeatCursor = false,
  }) : _snapshot = List<Message>.of(snapshot)
          ..sort((a, b) => b.createdAt.compareTo(a.createdAt));

  final List<Message> _snapshot;
  final bool repeatCursor;
  bool offline = true;
  bool budgetExceeded = false;
  int backfillRequests = 0;
  final List<_MessagePageCall> listCalls = [];
  final List<List<_MessagePageCall>> reconnectRuns = [];

  void beginReconnectProof() => reconnectRuns.add(<_MessagePageCall>[]);

  void insertAtHead(Iterable<Message> rows) {
    _snapshot.addAll(rows);
    _snapshot.sort((left, right) {
      final byTime = right.createdAt.compareTo(left.createdAt);
      return byTime != 0 ? byTime : right.id.compareTo(left.id);
    });
  }

  @override
  Future<PaginatedMessages> listMessages({
    required String conversationId,
    String? after,
    int limit = 50,
  }) async {
    final call = (after: after, limit: limit);
    listCalls.add(call);
    if (offline) throw connectivityError();
    if (reconnectRuns.isEmpty) {
      throw StateError('online backfill started outside a reconnect proof');
    }
    final reconnectCalls = reconnectRuns.last..add(call);
    backfillRequests++;
    if (reconnectCalls.length > _proofBackfillRequestBudget) {
      budgetExceeded = true;
      throw StateError('production backfill exceeded proof request budget');
    }
    if (repeatCursor) {
      final rows = _snapshot.take(limit).toList(growable: false);
      return PaginatedMessages(
        data: rows,
        nextCursor: 'repeated-proof-cursor',
        hasMore: true,
      );
    }
    // Production returns the last RETURNED row as nextCursor and treats
    // `after` EXCLUSIVELY. Stable row ids keep this boundary correct when new
    // rows are inserted at the head between reconnects.
    final boundary =
        after == null ? -1 : _snapshot.indexWhere((row) => row.id == after);
    if (after != null && boundary < 0) {
      throw StateError('unknown exclusive proof cursor: $after');
    }
    final start = boundary + 1;
    final end = min(start + limit, _snapshot.length);
    final rows = _snapshot.sublist(start, end);
    final hasMore = end < _snapshot.length;
    return PaginatedMessages(
      data: rows,
      nextCursor: hasMore && rows.isNotEmpty ? rows.last.id : null,
      hasMore: hasMore,
    );
  }

  @override
  Future<Message> sendMessage({
    required String conversationId,
    required String content,
    required String clientMessageId,
    String contentType = 'text',
    String? attachmentFileId,
    String? replyToId,
  }) =>
      Future.error(UnsupportedError('not used by backfill proof'));

  @override
  Future<void> markAsRead({
    required String conversationId,
    required String lastReadMessageId,
  }) async {}

  @override
  Future<List<Conversation>> listConversations() =>
      Future.error(UnsupportedError('not used by backfill proof'));

  @override
  Future<CappedListResult<Conversation>> listConversationsPage() =>
      Future.error(UnsupportedError('not used by backfill proof'));

  @override
  Future<Conversation> getConversation(String conversationId) =>
      Future.error(UnsupportedError('not used by backfill proof'));

  @override
  Future<List<MessageRecipient>> availableRecipients() =>
      Future.error(UnsupportedError('not used by backfill proof'));

  @override
  Future<CappedListResult<MessageRecipient>> availableRecipientsPage() =>
      Future.error(UnsupportedError('not used by backfill proof'));

  @override
  Future<String> createConversation({
    required List<String> participantIds,
    String type = 'direct',
    String? name,
  }) =>
      Future.error(UnsupportedError('not used by backfill proof'));
}

DioException connectivityError() => DioException(
      requestOptions: RequestOptions(path: '/messages'),
      type: DioExceptionType.connectionError,
    );

Future<void> drainEvents([int count = 30]) async {
  for (var i = 0; i < count; i++) {
    await Future<void>.delayed(Duration.zero);
  }
}

Future<void> proveD3(int seed) => runPropertyTrace(seed, (trace) async {
      final repository = _ControlledMessagesRepository();
      final history = MemoryMessageHistory()
        ..rows['deleted-before-start'] = message('deleted-before-start', -1)
        ..available = true;
      final controller = ConversationMessagesController.forTesting(
        repo: repository,
        conversationId: stateMachineConversation,
        currentUserId: stateMachineUser,
        historyRead: history.read,
        historyStore: history.store,
      );
      final initial = controller.loadInitialPage();
      trace.add(
        const CacheOperation(
          CacheOperationKind.beginLoad,
          'initialMessages',
        ),
      );
      await drainEvents(2);
      final live = message('live', 2);
      controller.handleRealtimeInsert(realtimeRecord(live));
      trace.add(
        const CacheOperation(
          CacheOperationKind.realtimeInsert,
          'messages:live',
        ),
      );
      await drainEvents();
      repository.pending.single.complete(
        PaginatedMessages(data: [message('history', 1)]),
      );
      trace.add(
        const CacheOperation(
          CacheOperationKind.completeLoad,
          'initialMessages:success:complete',
        ),
      );
      await initial;
      trace.add(
        const CacheOperation(
          CacheOperationKind.appRestart,
          'messages',
        ),
      );
      controller.dispose();
      final offline = (await history.read()).messages;
      trace.add(
        const CacheOperation(
          CacheOperationKind.readOfflineView,
          'messages',
        ),
      );
      // P5 guards D3: an additive row must not invalidate the in-flight full
      // refresh that establishes durable conversation history.
      if (offline.where((row) => row.id == 'history').single.content !=
          'payload-history') {
        _fail('P5', seed, trace, 'full history never reached durable cache');
      }
      final offlineIds = offline.map((row) => row.id).toSet();
      // P7: restart retains the later additive fact while still pruning a row
      // deleted by the complete snapshot captured before that fact arrived.
      if (offline.length != 2 ||
          !offlineIds.containsAll({'history', 'live'}) ||
          offlineIds.contains('deleted-before-start') ||
          offline.where((row) => row.id == 'live').single.content !=
              'payload-live') {
        _fail('P7', seed, trace, 'restart restored ${offline.length} rows');
      }
    });

Future<void> proveD4(int seed) => runPropertyTrace(seed, (trace) async {
      final history = MemoryMessageHistory();
      final seedRepository = _ControlledMessagesRepository();
      final seedController = ConversationMessagesController.forTesting(
        repo: seedRepository,
        conversationId: stateMachineConversation,
        currentUserId: stateMachineUser,
        historyRead: history.read,
        historyStore: history.store,
      );
      final initial = seedController.loadInitialPage();
      trace.add(
        const CacheOperation(
          CacheOperationKind.beginLoad,
          'initialMessages:m000',
        ),
      );
      await drainEvents(2);
      seedRepository.pending.single.complete(
        PaginatedMessages(data: [message('m000', 0)]),
      );
      trace.add(
        const CacheOperation(
          CacheOperationKind.completeLoad,
          'initialMessages:success:complete',
        ),
      );
      await initial;
      final outlier = message('m102', 102);
      seedController.handleRealtimeInsert(realtimeRecord(outlier));
      trace.add(
        const CacheOperation(
          CacheOperationKind.realtimeInsert,
          'messages:m102',
        ),
      );
      await drainEvents();
      seedController.dispose();
      trace.add(
        const CacheOperation(
          CacheOperationKind.appRestart,
          'messages',
        ),
      );

      final repository = _ControlledMessagesRepository()..offline = true;
      late void Function() reconnect;
      final controller = ConversationMessagesController(
        repo: repository,
        conversationId: stateMachineConversation,
        currentUserId: stateMachineUser,
        historyRead: history.read,
        historyStore: history.store,
        realtimeSubscribe: (_, __, onReconnect) {
          reconnect = onReconnect;
          return () async {};
        },
      );
      trace.add(const CacheOperation(CacheOperationKind.goOffline, 'messages'));
      await drainEvents();
      trace.add(
        const CacheOperation(
          CacheOperationKind.readOfflineView,
          'messages:m000,m102',
        ),
      );
      repository.offline = false;
      trace.add(const CacheOperation(CacheOperationKind.goOnline, 'messages'));
      reconnect();
      trace.add(
        const CacheOperation(
          CacheOperationKind.beginLoad,
          'backfillMessages',
        ),
      );
      await drainEvents(2);
      repository.pending.removeAt(0).complete(
            PaginatedMessages(
              data: [
                message('m102', 102),
                for (var i = 101; i >= 53; i--)
                  message('m${i.toString().padLeft(3, '0')}', i),
              ],
              nextCursor: 'bridge',
              hasMore: true,
            ),
          );
      trace.add(
        const CacheOperation(
          CacheOperationKind.completeLoad,
          'backfillMessages:newest-page:capped',
        ),
      );
      await drainEvents();
      if (repository.pending.isNotEmpty) {
        repository.pending.removeAt(0).complete(
              PaginatedMessages(
                data: [
                  for (var i = 52; i >= 3; i--)
                    message('m${i.toString().padLeft(3, '0')}', i),
                ],
                nextCursor: 'oldest',
                hasMore: true,
              ),
            );
        trace.add(
          const CacheOperation(
            CacheOperationKind.completeLoad,
            'backfillMessages:bridge:capped',
          ),
        );
      }
      await drainEvents();
      if (repository.pending.isNotEmpty) {
        repository.pending.removeAt(0).complete(
              PaginatedMessages(
                data: [
                  for (var i = 2; i >= 0; i--)
                    message('m${i.toString().padLeft(3, '0')}', i),
                ],
              ),
            );
        trace.add(
          const CacheOperation(
            CacheOperationKind.completeLoad,
            'backfillMessages:oldest:complete',
          ),
        );
      }
      await drainEvents();
      final cachedIds = history.rows.keys.toSet();
      controller.dispose();
      trace.add(
        const CacheOperation(
          CacheOperationKind.readOfflineView,
          'messages:after-backfill',
        ),
      );
      // P6 guards D4: terminating backfill must leave no gap inside the
      // server's contiguous m000..m102 range.
      final missing = [
        for (var i = 0; i <= 102; i++)
          if (!cachedIds.contains('m${i.toString().padLeft(3, '0')}')) i,
      ];
      if (missing.isNotEmpty) {
        _fail(
          'P6',
          seed,
          trace,
          'backfill terminated with ${missing.length} missing rows',
        );
      }
      // P8: the trace has a hard request budget; looping or cursor cycling is
      // a failure even when every returned row deduplicates.
      // One offline restore request plus three lawful <=50-row backfill pages.
      if (repository.listCalls.length > _proofBackfillRequestBudget) {
        _fail('P8', seed, trace, 'unbounded backfill request count');
      }
    });

Future<void> proveD5(int seed) => runPropertyTrace(seed, (trace) async {
      final database = AppDatabase(NativeDatabase.memory());
      try {
        const staleSnapshot = AttendanceDailySnapshot(
          baseUpdatedAt: '2026-08-14T07:00:00.000Z',
          studentStatuses: {
            stateMachineAttendanceA: 'present',
            stateMachineAttendanceB: 'present',
          },
        );
        final token = beginScopedCacheLoad(
          'attendance:$stateMachineTenant:class:2026-08-14',
        );
        trace.add(
          const CacheOperation(
            CacheOperationKind.beginLoad,
            'attendance:stale-server-snapshot',
          ),
        );
        final pending = SyncPayloads.attendanceOp(
          classId: 'class',
          date: '2026-08-14',
          studentStatuses: const {
            stateMachineAttendanceA: 'absent',
            stateMachineAttendanceB: 'late',
          },
          tenantId: stateMachineTenant,
          userId: stateMachineUser,
          baseUpdatedAt: staleSnapshot.baseUpdatedAt,
        );
        trace.add(
          const CacheOperation(
            CacheOperationKind.localAttendanceSave,
            'student-a:absent|student-b:late',
          ),
        );
        await applyAttendanceSnapshotResponse(
          dao: database.attendanceDao,
          tenantId: stateMachineTenant,
          classId: 'class',
          date: '2026-08-14',
          requestSucceeded: true,
          serverSnapshot: staleSnapshot,
          loadToken: token,
        );
        token.invalidate();
        trace.add(
          const CacheOperation(
            CacheOperationKind.completeLoad,
            'attendance:stale-server-snapshot',
          ),
        );
        final cached = await readCachedAttendanceSnapshot(
          database.attendanceDao,
          stateMachineTenant,
          'class',
          '2026-08-14',
        );
        final visible = overlayPendingAttendanceStatuses(
          studentStatuses: cached?.studentStatuses ?? const {},
          operations: [pending],
          tenantId: stateMachineTenant,
          userId: stateMachineUser,
          classId: 'class',
          date: '2026-08-14',
        );
        trace.add(
          const CacheOperation(
            CacheOperationKind.readOfflineView,
            'attendance:queued-roster-overlay',
          ),
        );
        if (visible.length != 2 ||
            visible[stateMachineAttendanceA] != 'absent' ||
            visible[stateMachineAttendanceB] != 'late' ||
            cached?.baseUpdatedAt != staleSnapshot.baseUpdatedAt) {
          _fail(
            'P9',
            seed,
            trace,
            'queued roster was not exact or changed the server base',
          );
        }
      } finally {
        await database.close();
      }
    });

class _PartialAttendanceReplayApi extends ApiClient {
  _PartialAttendanceReplayApi() : super(storage: FakeSecureStorage());

  int replayPosts = 0;
  Map<String, dynamic> record = const {
    'id': stateMachineAttendanceRecord,
    'class_id': stateMachineAttendanceClass,
    'date': '2026-08-14T00:00:00.000Z',
    'status': 'completed',
    'updated_at': '2026-08-14T09:00:00.000Z',
    'attendance_entries': [
      {'student_id': stateMachineAttendanceA, 'status': 'present'},
    ],
  };

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async =>
      Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: {'data': record} as T,
      );

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    final payload = Map<String, dynamic>.from(data as Map);
    if (path != '/sync/record/attendance_records' ||
        payload['id'] != stateMachineAttendanceRecord ||
        payload['_base_updated_at'] != '2026-08-14T09:00:00.000Z') {
      throw StateError('partial attendance replay lost its commit anchor');
    }
    replayPosts++;
    record = {
      ...record,
      'attendance_entries': payload['entries'],
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

Future<void> proveD6(int seed) => runPropertyTrace(seed, (trace) async {
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      await queue.enqueue(
        SyncPayloads.attendanceOp(
          classId: stateMachineAttendanceClass,
          date: '2026-08-14',
          studentStatuses: const {
            stateMachineAttendanceA: 'present',
            stateMachineAttendanceB: 'absent',
          },
          tenantId: stateMachineTenant,
          userId: stateMachineUser,
          recordId: stateMachineAttendanceRecord,
          baseUpdatedAt: '2026-08-14T09:00:00.000Z',
        ),
      );
      trace.add(
        const CacheOperation(
          CacheOperationKind.serverInsert,
          'attendance:first-bulk-only',
        ),
      );
      final api = _PartialAttendanceReplayApi();
      final processed = await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentTenantId: () => stateMachineTenant,
        currentUserId: () => stateMachineUser,
        allowLegacyUnownedOperations: false,
      ).processQueue();
      trace.add(
        const CacheOperation(
          CacheOperationKind.goOnline,
          'attendance:resume-partial-commit',
        ),
      );
      final statuses = {
        for (final entry in api.record['attendance_entries'] as List)
          (entry as Map)['student_id']: entry['status'],
      };
      if (processed != 1 ||
          api.replayPosts != 1 ||
          queue.all.isNotEmpty ||
          statuses[stateMachineAttendanceA] != 'present' ||
          statuses[stateMachineAttendanceB] != 'absent') {
        _fail(
          'P10',
          seed,
          trace,
          'anchored partial attendance did not replay exactly once',
        );
      }
    });

Future<void> proveD7(int seed) => runPropertyTrace(seed, (trace) async {
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      final chat = makeOp(id: 'state-chat', table: 'messages').copyWith(
        tenantId: stateMachineTenant,
        userId: stateMachineUser,
        data: const {
          'conversationId': stateMachineConversation,
          'content': 'routine update',
          'clientMessageId': 'state-chat',
        },
      );
      final incident = makeOp(id: 'state-incident', table: 'messages').copyWith(
        tenantId: stateMachineTenant,
        userId: stateMachineUser,
        data: const {
          offlineActionKey: createSecurityIncidentOfflineAction,
          'id': 'state-incident',
          'description': 'perimeter breach',
        },
      );
      await queue.enqueue(chat);
      await queue.enqueue(incident);
      trace.add(
        const CacheOperation(
          CacheOperationKind.serverInsert,
          'queue:chat+security-incident',
        ),
      );
      var chatRequests = 0;
      var incidentRequests = 0;
      Future<void> replay(SyncOperation operation) async {
        if (operation.data[offlineActionKey] ==
            createSecurityIncidentOfflineAction) {
          incidentRequests++;
          return;
        }
        chatRequests++;
        final request = RequestOptions(method: 'POST', path: '/messages');
        throw DioException(
          requestOptions: request,
          response: Response<void>(
            requestOptions: request,
            statusCode: 429,
            headers: Headers.fromMap({
              'retry-after-long': ['86400'],
            }),
          ),
          type: DioExceptionType.badResponse,
        );
      }

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: RecordingApiClient(),
        queue: queue,
        currentTenantId: () => stateMachineTenant,
        currentUserId: () => stateMachineUser,
        allowLegacyUnownedOperations: false,
        messageReplay: replay,
      );
      await service.processQueue();
      trace.add(
        const CacheOperation(
          CacheOperationKind.completeLoad,
          'queue:chat-rate-limited',
        ),
      );
      await service.processQueue();
      trace.add(
        const CacheOperation(
          CacheOperationKind.goOnline,
          'queue:security-incident-replay',
        ),
      );
      if (chatRequests != 1 ||
          incidentRequests != 1 ||
          queue.all.length != 2 ||
          queue.all.where((op) => op.id == chat.id).length != 1 ||
          queue.all.singleWhere((op) => op.id == incident.id).status !=
              SyncStatus.committed) {
        _fail(
          'P11',
          seed,
          trace,
          'chat quota crossed handler boundary: chat=$chatRequests '
              'incident=$incidentRequests retained=${queue.all.map((op) => op.id)}',
        );
      }
    });

class _StateMachineConnectivityApi extends ApiClient {
  _StateMachineConnectivityApi() : super(storage: FakeSecureStorage());

  bool offline = true;
  int requests = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    requests++;
    if (offline) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

Future<void> proveD8(int seed) => runPropertyTrace(seed, (trace) async {
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      for (var index = 0; index < 3; index++) {
        await queue.enqueue(
          makeOp(id: 'network-$index').copyWith(
            tenantId: stateMachineTenant,
            userId: stateMachineUser,
          ),
        );
      }
      final api = _StateMachineConnectivityApi();
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentTenantId: () => stateMachineTenant,
        currentUserId: () => stateMachineUser,
        allowLegacyUnownedOperations: false,
      );
      trace.add(const CacheOperation(CacheOperationKind.goOffline, 'queue'));
      await service.processQueue();
      await service.processQueue();
      trace.add(
        CacheOperation(
          CacheOperationKind.completeLoad,
          'queue:offline-requests=${api.requests}',
        ),
      );
      if (api.requests != 1 ||
          queue.all.length != 3 ||
          queue.all.any((operation) => operation.retries != 0)) {
        _fail(
          'P12',
          seed,
          trace,
          'connectivity drain spun or charged writes: requests=${api.requests} '
              'retries=${queue.all.map((operation) => operation.retries)}',
        );
      }

      api.offline = false;
      trace.add(const CacheOperation(CacheOperationKind.goOnline, 'queue'));
      final processed = await service.processQueue(connectivityRestored: true);
      if (processed != 3 || api.requests != 4 || queue.all.isNotEmpty) {
        _fail(
          'P12',
          seed,
          trace,
          'reconnect did not replay exactly once: processed=$processed '
              'requests=${api.requests} retained=${queue.all.length}',
        );
      }
    });

enum _GeneratedLoadKind {
  todayClinic,
  allClinicHistory,
  initialMessages,
  backfillMessages,
  attendanceSnapshot,
}

class _ServerRow<T> {
  _ServerRow(this.value);

  T value;
  bool deleted = false;
}

class _ClinicLoad {
  _ClinicLoad({
    required this.kind,
    required this.scope,
    required this.generation,
    required this.client,
    required this.container,
    required this.future,
    required this.snapshotRows,
  });

  final _GeneratedLoadKind kind;
  final String scope;
  final int generation;
  final ControlledClinicClient client;
  final ProviderContainer container;
  final Future<List<ClinicVisit>> future;
  final List<ClinicVisit> snapshotRows;
  bool disposed = false;
  bool? willSucceed;
  bool? willReportPartial;
}

class _MessageLoad {
  _MessageLoad({
    required this.kind,
    required this.generation,
    required this.completer,
    required this.future,
    required this.snapshotRows,
  });

  final _GeneratedLoadKind kind;
  final int generation;
  final Completer<PaginatedMessages> completer;
  final Future<void> future;
  final List<Message> snapshotRows;
  bool disposed = false;
  bool? willSucceed;
  bool? willReportPartial;
}

class _AttendanceLoad {
  _AttendanceLoad(this.generation, this.token);

  final int generation;
  final CacheLoadToken token;
  bool disposed = false;
  bool? willSucceed;
  bool? willReportPartial;
}

class _ClinicRangeRevision {
  const _ClinicRangeRevision(this.generation, this.todayOnly);

  final int generation;
  final bool todayOnly;

  bool covers(ClinicVisit visit, String today) =>
      !todayOnly || visit.visitDate == today;
}

/// Stateful oracle used by the random budget. The server maps retain tombstones,
/// the Drift/message stores are the durable implementation state, and the load
/// records retain logical scope, monotonic generation, and completion semantics.
class _CacheRefreshStateMachine {
  _CacheRefreshStateMachine._(this.seed, this.random, this.database)
      : clinicCache = ClinicVisitHistoryCache(database.clinicVisitsDao),
        messageController = _newMessageController(
          _ControlledMessagesRepository(),
          MemoryMessageHistory(),
        ) {
    messageRepository = _ControlledMessagesRepository();
    messageHistory = MemoryMessageHistory();
    messageController.dispose();
    messageController =
        _newMessageController(messageRepository, messageHistory);
  }

  static Future<_CacheRefreshStateMachine> create(int seed) async =>
      _CacheRefreshStateMachine._(
        seed,
        Random(seed),
        AppDatabase(NativeDatabase.memory()),
      );

  final int seed;
  final Random random;
  final AppDatabase database;
  final ClinicVisitHistoryCache clinicCache;
  final List<CacheOperation> trace = [];
  final Map<String, _ServerRow<ClinicVisit>> clinicServer = {};
  final Map<String, ClinicVisit> expectedClinicCache = {};
  final Map<String, int> clinicKeyGeneration = {};
  final List<_ClinicRangeRevision> clinicRangeGenerations = [];
  final Map<String, _ServerRow<Message>> messageServer = {};
  final Map<String, Message> expectedMessageCache = {};
  final Map<String, int> messageKeyGeneration = {};
  final List<_ClinicLoad> clinicLoads = [];
  final List<_MessageLoad> messageLoads = [];
  final List<_AttendanceLoad> attendanceLoads = [];
  final Map<String, int> logicalGeneration = {};
  late _ControlledMessagesRepository messageRepository;
  late MemoryMessageHistory messageHistory;
  late ConversationMessagesController messageController;
  AttendanceDailySnapshot? attendanceServer;
  AttendanceDailySnapshot? expectedAttendanceCache;
  SyncOperation? pendingAttendance;
  Map<String, String> expectedPendingAttendance = {};
  int _nextGeneration = 0;
  int _nextClinicId = 0;
  int _nextMessageId = 0;
  int _nextAttendanceVersion = 0;
  int generatedBackfillRuns = 0;
  int generatedGapProofs = 0;
  int generatedCycleProofs = 0;
  int generatedContinuationProofs = 0;
  int generatedChangingHeadProofs = 0;
  int _executedOperations = 0;
  int _operationBudget = 0;
  bool _online = true;
  bool _forceCap = false;

  static ConversationMessagesController _newMessageController(
    _ControlledMessagesRepository repository,
    MemoryMessageHistory history,
  ) =>
      ConversationMessagesController.forTesting(
        repo: repository,
        conversationId: stateMachineConversation,
        currentUserId: stateMachineUser,
        historyRead: history.read,
        historyStore: history.store,
      );

  Future<void> run(int steps) async {
    _operationBudget = steps;
    if (steps > 0) {
      await _runGeneratedBackfill(forceCycle: seed.isOdd);
      _executedOperations++;
      await _assertAfterEveryStep();
    }
    for (var step = 1; step < steps; step++) {
      await _step();
      _executedOperations++;
      await _assertAfterEveryStep();
    }
  }

  Future<void> close() async {
    final pendingClinicFutures = <Future<void>>[];
    for (final load in clinicLoads) {
      load.disposed = true;
      load.container.dispose();
      if (!load.client.response.isCompleted) {
        load.client.response.completeError(connectivityError());
      }
      pendingClinicFutures.add(load.future.then<void>((_) {}, onError: (_) {}));
    }
    final pendingMessageFutures = <Future<void>>[];
    for (final load in messageLoads) {
      if (!load.completer.isCompleted) {
        load.completer.completeError(connectivityError());
      }
      pendingMessageFutures
          .add(load.future.then<void>((_) {}, onError: (_) {}));
    }
    for (final load in attendanceLoads) {
      load.token.invalidate();
    }
    messageController.dispose();
    await Future.wait([...pendingClinicFutures, ...pendingMessageFutures]);
    await drainEvents(5);
    await database.close();
  }

  Future<void> _step() async {
    switch (random.nextInt(CacheOperationKind.values.length)) {
      case 0:
        _serverInsert();
      case 1:
        _serverSoftDelete();
      case 2:
        _forceCap = true;
        _record(CacheOperationKind.serverHardTruncateToCap, 'next response');
      case 3:
        await _beginRandomLoad();
      case 4:
        await _completeRandomLoad();
      case 5:
        _disposeRandomLoad();
      case 6:
        await _realtimeInsert();
      case 7:
        await _sendMessage();
      case 8:
        _online = false;
        messageRepository.offline = true;
        _record(CacheOperationKind.goOffline, 'all surfaces');
      case 9:
        _online = true;
        messageRepository.offline = false;
        _record(CacheOperationKind.goOnline, 'all surfaces');
      case 10:
        _record(CacheOperationKind.readOfflineView, 'all durable scopes');
      case 11:
        _appRestart();
      case 12:
        _localAttendanceSave();
    }
  }

  void _serverInsert() {
    switch (random.nextInt(3)) {
      case 0:
        final id = 'c${_nextClinicId++}';
        final date = random.nextBool() ? _today : _yesterday;
        clinicServer[id] = _ServerRow(
          clinicVisit(id, date: date, payload: 'v${trace.length}'),
        );
        _record(CacheOperationKind.serverInsert, 'clinic:$id:$date');
      case 1:
        final id = 'm${(_nextMessageId++).toString().padLeft(3, '0')}';
        messageServer[id] = _ServerRow(message(id, _nextMessageId));
        _record(CacheOperationKind.serverInsert, 'messages:$id');
      case 2:
        attendanceServer = AttendanceDailySnapshot(
          baseUpdatedAt: '2026-08-13T00:${_nextAttendanceVersion++}:00.000Z',
          studentStatuses: {
            stateMachineAttendanceA: random.nextBool() ? 'present' : 'late',
            stateMachineAttendanceB: 'present',
          },
        );
        _record(CacheOperationKind.serverInsert, 'attendance:snapshot');
    }
  }

  void _localAttendanceSave() {
    expectedPendingAttendance = {
      stateMachineAttendanceA: random.nextBool() ? 'absent' : 'late',
      stateMachineAttendanceB: random.nextBool() ? 'present' : 'excused',
    };
    pendingAttendance = SyncPayloads.attendanceOp(
      classId: 'class',
      date: 'date',
      studentStatuses: expectedPendingAttendance,
      tenantId: stateMachineTenant,
      userId: stateMachineUser,
      baseUpdatedAt: expectedAttendanceCache?.baseUpdatedAt,
    );
    _record(
      CacheOperationKind.localAttendanceSave,
      expectedPendingAttendance.entries
          .map((entry) => '${entry.key}:${entry.value}')
          .join('|'),
    );
  }

  void _serverSoftDelete() {
    final liveClinic =
        clinicServer.values.where((row) => !row.deleted).toList();
    final liveMessages =
        messageServer.values.where((row) => !row.deleted).toList();
    final surface = random.nextInt(3);
    if (surface == 0 && liveClinic.isNotEmpty) {
      final row = liveClinic[random.nextInt(liveClinic.length)];
      row.deleted = true;
      _record(CacheOperationKind.serverSoftDelete, 'clinic:${row.value.id}');
    } else if (surface == 1 && liveMessages.isNotEmpty) {
      final row = liveMessages[random.nextInt(liveMessages.length)];
      row.deleted = true;
      _record(CacheOperationKind.serverSoftDelete, 'messages:${row.value.id}');
    } else {
      attendanceServer = null;
      _record(CacheOperationKind.serverSoftDelete, 'attendance:snapshot');
    }
  }

  Future<void> _beginRandomLoad() async {
    final kind = _GeneratedLoadKind.values[random.nextInt(5)];
    switch (kind) {
      case _GeneratedLoadKind.todayClinic:
      case _GeneratedLoadKind.allClinicHistory:
        await _beginClinicLoad(kind);
      case _GeneratedLoadKind.initialMessages:
        await _beginMessageLoad(kind);
      case _GeneratedLoadKind.backfillMessages:
        await _runGeneratedBackfill();
      case _GeneratedLoadKind.attendanceSnapshot:
        _beginAttendanceLoad();
    }
  }

  Future<void> _beginClinicLoad(_GeneratedLoadKind kind) async {
    if (clinicLoads.length >= 3) {
      _record(CacheOperationKind.beginLoad, '${kind.name}:budget-skip');
      return;
    }
    final client = ControlledClinicClient();
    final container = clinicContainer(client, database);
    final future = kind == _GeneratedLoadKind.todayClinic
        ? container.read(todayClinicVisitsProvider.future)
        : container.read(clinicVisitsProvider.future);
    final scope = kind == _GeneratedLoadKind.todayClinic
        ? 'clinic:today:$_today'
        : 'clinic:all';
    final generation = ++_nextGeneration;
    logicalGeneration[scope] = generation;
    final snapshotRows = clinicServer.values
        .where((row) => !row.deleted)
        .map((row) => row.value)
        .where(
          (visit) =>
              kind != _GeneratedLoadKind.todayClinic ||
              visit.visitDate == _today,
        )
        .toList();
    clinicLoads.add(
      _ClinicLoad(
        kind: kind,
        scope: scope,
        generation: generation,
        client: client,
        container: container,
        future: future,
        snapshotRows: snapshotRows,
      ),
    );
    await client.requested.future;
    _record(CacheOperationKind.beginLoad, kind.name);
  }

  Future<void> _beginMessageLoad(_GeneratedLoadKind kind) async {
    if (messageLoads.length >= 3 || !_online) {
      _record(CacheOperationKind.beginLoad, '${kind.name}:budget-skip');
      return;
    }
    final before = messageRepository.pending.length;
    final future = messageController.loadInitialPage();
    await drainEvents(2);
    if (messageRepository.pending.length == before) {
      _record(CacheOperationKind.beginLoad, '${kind.name}:no-request');
      return;
    }
    final generation = ++_nextGeneration;
    logicalGeneration['messages:history'] = generation;
    final snapshotRows = messageServer.values
        .where((row) => !row.deleted)
        .map((row) => row.value)
        .toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    messageLoads.add(
      _MessageLoad(
        kind: kind,
        generation: generation,
        completer: messageRepository.pending.last,
        future: future,
        snapshotRows: snapshotRows,
      ),
    );
    _record(CacheOperationKind.beginLoad, kind.name);
  }

  Future<void> _runGeneratedBackfill({bool? forceCycle}) async {
    final proofIndex = generatedBackfillRuns++;
    final repeatsCursor = forceCycle ?? (seed + proofIndex).isOdd;
    final prefix = 'proof-$seed-$proofIndex';
    final rowCount = repeatsCursor ? 2 : 202 + ((seed + proofIndex) % 98);
    final snapshot = [
      for (var index = 0; index < rowCount; index++)
        message('$prefix-m${index.toString().padLeft(3, '0')}', index),
    ];
    final history = MemoryMessageHistory()..available = true;
    if (repeatsCursor) {
      generatedCycleProofs++;
      final anchor = message('$prefix-anchor-not-on-server', -1);
      history.rows[anchor.id] = anchor;
    } else {
      generatedGapProofs++;
      history.rows[snapshot.first.id] = snapshot.first;
      history.rows[snapshot.last.id] = snapshot.last;
    }
    final repository = _BoundedSnapshotMessagesRepository(
      snapshot: snapshot,
      repeatCursor: repeatsCursor,
    );
    late void Function() reconnect;
    final controller = ConversationMessagesController(
      repo: repository,
      conversationId: stateMachineConversation,
      currentUserId: stateMachineUser,
      historyRead: history.read,
      historyStore: history.store,
      realtimeSubscribe: (_, __, onReconnect) {
        reconnect = onReconnect;
        return () async {};
      },
    );
    try {
      // Let the real initial-load caller fail offline and restore its durable
      // contiguous-history evidence before the reconnect callback is invoked.
      await drainEvents();
      repository.offline = false;
      _record(
        CacheOperationKind.beginLoad,
        'backfillMessages:${repeatsCursor ? 'cycle' : 'gap'}:$rowCount',
      );
      repository.beginReconnectProof();
      reconnect();
      for (var turn = 0; turn < 100; turn++) {
        await drainEvents(1);
        if (repository.budgetExceeded) break;
        final runCalls = repository.reconnectRuns.single;
        if (repeatsCursor && runCalls.length >= 2) break;
        if (!repeatsCursor &&
            runCalls.length >= _proofBackfillRequestBudget &&
            history.metadata.backfillCursor == snapshot[rowCount - 200].id) {
          break;
        }
      }
      await drainEvents(10);
      _record(
        CacheOperationKind.completeLoad,
        'backfillMessages:first-requests='
        '${repository.reconnectRuns.single.length}',
      );

      // P8 executes the production reconnect loop against a hard fake-server
      // budget. A missing overlap/cursor/terminal stop crosses this boundary.
      if (repository.budgetExceeded ||
          repository.reconnectRuns.any(
            (run) => run.length > _proofBackfillRequestBudget,
          )) {
        _fail(
          'P8',
          seed,
          trace,
          'production backfill used ${repository.backfillRequests} requests',
        );
      }
      if (repeatsCursor) {
        final cycleCalls = repository.reconnectRuns.first;
        final exactCycleRows = snapshot.every(
          (row) => history.rows[row.id]?.content == row.content,
        );
        final exactCycleState = snapshot.every(
          (row) =>
              controller.state.messages
                  .where((visible) => visible.id == row.id)
                  .length ==
              1,
        );
        if (repository.reconnectRuns.length != 1 ||
            cycleCalls.length != 2 ||
            cycleCalls.map((call) => call.after).join('|') !=
                'null|repeated-proof-cursor' ||
            !exactCycleRows ||
            !exactCycleState) {
          _fail(
            'P8',
            seed,
            trace,
            'cursor-cycle termination did not persist both tagged rows',
          );
        }
        return;
      }

      // P6 first forces a real continuation: >200 tagged rows cannot finish
      // within the four-request production budget. The saved cursor is the
      // last RETURNED row and is therefore exclusive on the resumed query.
      final firstRun = repository.reconnectRuns.single;
      if (rowCount <= 200) {
        _fail(
          'P6',
          seed,
          trace,
          'generated dataset cannot reach continuation: rows=$rowCount',
        );
      }
      final savedCursorRow = snapshot[rowCount - 200];
      final firstExpectedAfter = <String?>[
        null,
        snapshot[rowCount - 50].id,
        snapshot[rowCount - 100].id,
        snapshot[rowCount - 150].id,
      ];
      final firstExpectedHeadIds = snapshot.reversed
          .take(50)
          .map((row) => row.id)
          .toList(growable: false);
      if (firstRun.length != _proofBackfillRequestBudget ||
          firstRun.map((call) => call.after).join('|') !=
              firstExpectedAfter.join('|') ||
          history.metadata.backfillCursor != savedCursorRow.id ||
          history.metadata.pendingNewestIds.join('|') !=
              firstExpectedHeadIds.join('|') ||
          history.rows.length != 201 ||
          history.rows.containsKey(snapshot[rowCount - 201].id)) {
        _fail(
          'P6',
          seed,
          trace,
          'four-page continuation was not persisted exactly: '
              'rows=$rowCount cached=${history.rows.length} '
              'cursor=${history.metadata.backfillCursor} '
              'calls=${firstRun.map((call) => call.after).toList()}',
        );
      }
      generatedContinuationProofs++;

      final inserted = [
        for (var index = 0; index < 1 + ((seed + proofIndex) % 3); index++)
          message(
            '$prefix-between-reconnects-$index',
            rowCount + index,
          ),
      ];
      repository.insertAtHead(inserted);
      _record(
        CacheOperationKind.serverInsert,
        'backfillMessages:head-mutation:${inserted.length}',
      );
      repository.beginReconnectProof();
      reconnect();
      final expectedRows = [...snapshot, ...inserted];
      for (var turn = 0; turn < 100; turn++) {
        await drainEvents(1);
        if (repository.budgetExceeded) break;
        if (history.metadata.backfillCursor == null &&
            history.rows.length == expectedRows.length) {
          break;
        }
      }
      await drainEvents(10);
      _record(
        CacheOperationKind.completeLoad,
        'backfillMessages:resume-requests='
        '${repository.reconnectRuns.last.length}',
      );
      if (repository.budgetExceeded ||
          repository.reconnectRuns.any(
            (run) => run.length > _proofBackfillRequestBudget,
          )) {
        _fail(
          'P8',
          seed,
          trace,
          'a reconnect exceeded the per-run request budget: '
              '${repository.reconnectRuns.map((run) => run.length).toList()}',
        );
      }

      // P6 asserts counts and tagged content in both durable and visible state.
      // The page boundary, first unreturned row, new head, and resumed tail must
      // each appear exactly once after the changing-head continuation clears.
      final expected = {for (final row in expectedRows) row.id: row.content};
      final missing = expected.entries
          .where((entry) => history.rows[entry.key]?.content != entry.value)
          .map((entry) => entry.key)
          .toList(growable: false);
      final unexpected = history.rows.keys
          .where((id) => !expected.containsKey(id))
          .toList(growable: false);
      final resumeCalls = repository.reconnectRuns.last;
      final expectedResumeRequests = 1 + ((rowCount - 200) / 50).ceil();
      final boundaryIds = <String>{
        inserted.first.id,
        snapshot[rowCount - 50].id,
        savedCursorRow.id,
        snapshot[rowCount - 201].id,
      };
      final duplicatedVisible = boundaryIds
          .where(
            (id) =>
                controller.state.messages.where((row) => row.id == id).length !=
                1,
          )
          .toList(growable: false);
      final expectedHeadIds = [
        ...inserted.reversed.map((row) => row.id),
        ...snapshot.reversed.map((row) => row.id),
      ].take(50).toList(growable: false);
      if (repository.reconnectRuns.length != 2 ||
          history.rows.length != expectedRows.length ||
          missing.isNotEmpty ||
          unexpected.isNotEmpty ||
          controller.state.messages.length != expectedRows.length ||
          duplicatedVisible.isNotEmpty ||
          resumeCalls.length != expectedResumeRequests ||
          resumeCalls.first.after != null ||
          resumeCalls[1].after != savedCursorRow.id ||
          repository.reconnectRuns
              .expand((run) => run)
              .any((call) => call.limit != 50) ||
          history.metadata.backfillCursor != null ||
          history.metadata.pendingNewestIds.isNotEmpty ||
          history.metadata.contiguousIds.join('|') !=
              expectedHeadIds.join('|')) {
        _fail(
          'P6',
          seed,
          trace,
          'changing-head resume diverged: expected=${expectedRows.length} '
              'actual=${history.rows.length} missing=${missing.take(3).toList()} '
              'extra=${unexpected.take(3).toList()} '
              'duplicates=${duplicatedVisible.take(3).toList()} '
              'runs=${repository.reconnectRuns.map((run) => run.length).toList()} '
              'cursor=${history.metadata.backfillCursor}',
        );
      }
      generatedChangingHeadProofs++;
    } finally {
      controller.dispose();
    }
  }

  void _beginAttendanceLoad() {
    if (attendanceLoads.length >= 3) {
      _record(
        CacheOperationKind.beginLoad,
        '${_GeneratedLoadKind.attendanceSnapshot.name}:budget-skip',
      );
      return;
    }
    final generation = ++_nextGeneration;
    logicalGeneration['attendance'] = generation;
    attendanceLoads.add(
      _AttendanceLoad(
        generation,
        beginScopedCacheLoad('attendance:$stateMachineTenant:class:date'),
      ),
    );
    _record(
      CacheOperationKind.beginLoad,
      _GeneratedLoadKind.attendanceSnapshot.name,
    );
  }

  Future<void> _completeRandomLoad() async {
    final available = <Object>[
      ...clinicLoads.where((load) => load.willSucceed == null),
      ...messageLoads.where((load) => load.willSucceed == null),
      ...attendanceLoads.where((load) => load.willSucceed == null),
    ];
    if (available.isEmpty) {
      _record(CacheOperationKind.completeLoad, 'none');
      return;
    }
    final load = available[random.nextInt(available.length)];
    final succeeds = _online && random.nextInt(5) != 0;
    final partial = succeeds && (_forceCap || random.nextInt(4) == 0);
    _forceCap = false;
    if (load is _ClinicLoad) {
      await _completeClinic(load, succeeds, partial);
    } else if (load is _MessageLoad) {
      await _completeMessages(load, succeeds, partial);
    } else {
      await _completeAttendance(load as _AttendanceLoad, succeeds);
    }
  }

  bool _clinicLoadCovers(_ClinicLoad load, ClinicVisit visit) =>
      load.kind == _GeneratedLoadKind.allClinicHistory ||
      visit.visitDate == _today;

  bool _clinicModelWriteProtected(int generation, ClinicVisit visit) =>
      (clinicKeyGeneration[visit.id] ?? 0) > generation ||
      clinicRangeGenerations.any(
        (range) => range.generation > generation && range.covers(visit, _today),
      );

  Future<void> _completeClinic(
    _ClinicLoad load,
    bool succeeds,
    bool partial,
  ) async {
    load.willSucceed = succeeds;
    load.willReportPartial = partial;
    final before = Map<String, ClinicVisit>.of(expectedClinicCache);
    final rows = load.snapshotRows;
    if (succeeds) {
      load.client.response.complete(
        partial
            ? rows.take(3).map((row) => row.toJson()).toList()
            : clinicEnvelope(rows),
      );
    } else {
      load.client.response.completeError(connectivityError());
    }
    try {
      await load.future;
    } on DioException catch (error) {
      // A failed read with no cached/queued evidence propagates the outage
      // instead of publishing an empty medical log (offlineRowsOrThrow). Only
      // the outage this step injected is tolerated.
      if (succeeds || error.type != DioExceptionType.connectionError) rethrow;
    } catch (_) {
      if (!load.disposed) rethrow;
    }
    final ownsScope =
        !load.disposed && logicalGeneration[load.scope] == load.generation;
    if (succeeds && ownsScope) {
      final incoming = (partial ? rows.take(3) : rows).where(
        (row) => !_clinicModelWriteProtected(load.generation, row),
      );
      if (!partial) {
        final coveredBefore = expectedClinicCache.values
            .where((visit) => _clinicLoadCovers(load, visit))
            .where(
              (visit) => !_clinicModelWriteProtected(load.generation, visit),
            )
            .map((visit) => visit.id)
            .toList();
        for (final id in coveredBefore) {
          expectedClinicCache.remove(id);
          clinicKeyGeneration[id] = load.generation;
        }
      }
      for (final row in incoming) {
        expectedClinicCache[row.id] = row;
        clinicKeyGeneration[row.id] = load.generation;
      }
      if (!partial) {
        clinicRangeGenerations.add(
          _ClinicRangeRevision(
            load.generation,
            load.kind == _GeneratedLoadKind.todayClinic,
          ),
        );
      }
    }
    if (!succeeds && !_sameClinicMap(before, expectedClinicCache)) {
      _fail('P3', seed, trace, 'failed clinic request mutated model cache');
    }
    load.container.dispose();
    _record(
      CacheOperationKind.completeLoad,
      '${load.kind.name}:${succeeds ? 'success' : 'failure'}:'
      '${partial ? 'capped' : 'complete'}',
    );
  }

  Future<void> _completeMessages(
    _MessageLoad load,
    bool succeeds,
    bool partial,
  ) async {
    load.willSucceed = succeeds;
    load.willReportPartial = partial;
    final before = Map<String, Message>.of(expectedMessageCache);
    final rows = load.snapshotRows;
    if (succeeds) {
      load.completer.complete(
        PaginatedMessages(
          data: partial ? rows.take(3).toList() : rows,
          nextCursor: partial ? 'bounded-next' : null,
          hasMore: partial,
        ),
      );
    } else {
      load.completer.completeError(connectivityError());
    }
    await load.future;
    final ownsScope = !load.disposed &&
        logicalGeneration['messages:history'] == load.generation;
    if (succeeds && ownsScope) {
      final incoming = (partial ? rows.take(3) : rows).where(
        (row) => (messageKeyGeneration[row.id] ?? 0) <= load.generation,
      );
      if (!partial) {
        final removable = expectedMessageCache.keys
            .where(
              (id) => (messageKeyGeneration[id] ?? 0) <= load.generation,
            )
            .toList();
        for (final id in removable) {
          expectedMessageCache.remove(id);
          messageKeyGeneration[id] = load.generation;
        }
      }
      for (final row in incoming) {
        expectedMessageCache[row.id] = row;
        messageKeyGeneration[row.id] = load.generation;
      }
    }
    if (!succeeds && !_sameMessageMap(before, expectedMessageCache)) {
      _fail('P3', seed, trace, 'failed message request mutated model cache');
    }
    _record(
      CacheOperationKind.completeLoad,
      '${load.kind.name}:${succeeds ? 'success' : 'failure'}:'
      '${partial ? 'capped' : 'complete'}',
    );
  }

  Future<void> _completeAttendance(
    _AttendanceLoad load,
    bool succeeds,
  ) async {
    load.willSucceed = succeeds;
    load.willReportPartial = false;
    final before = expectedAttendanceCache;
    await applyAttendanceSnapshotResponse(
      dao: database.attendanceDao,
      tenantId: stateMachineTenant,
      classId: 'class',
      date: 'date',
      requestSucceeded: succeeds,
      serverSnapshot: attendanceServer,
      loadToken: load.token,
    );
    final ownsScope =
        !load.disposed && logicalGeneration['attendance'] == load.generation;
    if (succeeds && ownsScope) {
      expectedAttendanceCache =
          attendanceServer ?? const AttendanceDailySnapshot.knownAbsent();
    }
    if (!succeeds && !_sameAttendance(before, expectedAttendanceCache)) {
      _fail('P3', seed, trace, 'failed attendance request mutated cache');
    }
    load.token.invalidate();
    _record(
      CacheOperationKind.completeLoad,
      'attendanceSnapshot:${succeeds ? 'success' : 'failure'}:complete',
    );
  }

  void _disposeRandomLoad() {
    final live = <Object>[
      ...clinicLoads
          .where((load) => load.willSucceed == null && !load.disposed),
      ...messageLoads
          .where((load) => load.willSucceed == null && !load.disposed),
      ...attendanceLoads.where(
        (load) => load.willSucceed == null && !load.disposed,
      ),
    ];
    if (live.isEmpty) {
      _record(CacheOperationKind.disposeLoad, 'none');
      return;
    }
    final load = live[random.nextInt(live.length)];
    if (load is _ClinicLoad) {
      load.disposed = true;
      load.container.dispose();
      if (logicalGeneration[load.scope] == load.generation) {
        logicalGeneration.remove(load.scope);
      }
      _record(CacheOperationKind.disposeLoad, load.kind.name);
    } else if (load is _MessageLoad) {
      _disposeMessageController();
      _record(CacheOperationKind.disposeLoad, load.kind.name);
    } else {
      final attendance = load as _AttendanceLoad;
      attendance.disposed = true;
      attendance.token.invalidate();
      if (logicalGeneration['attendance'] == attendance.generation) {
        logicalGeneration.remove('attendance');
      }
      _record(CacheOperationKind.disposeLoad, 'attendanceSnapshot');
    }
  }

  Future<void> _realtimeInsert() async {
    final id = 'm${(_nextMessageId++).toString().padLeft(3, '0')}';
    final row = message(id, _nextMessageId);
    messageServer[id] = _ServerRow(row);
    final activeGeneration = logicalGeneration['messages:history'];
    messageController.handleRealtimeInsert(realtimeRecord(row));
    await drainEvents(5);
    expectedMessageCache[id] = row;
    messageKeyGeneration[id] = ++_nextGeneration;
    _record(CacheOperationKind.realtimeInsert, 'messages:$id');
    // P5 guards D3: additive writes do not claim the full/backfill token.
    if (logicalGeneration['messages:history'] != activeGeneration) {
      _fail('P5', seed, trace, 'model additive write invalidated load');
    }
  }

  Future<void> _sendMessage() async {
    final activeGeneration = logicalGeneration['messages:history'];
    await messageController.sendMessage('generated-${trace.length}');
    final row = messageRepository.serverRows.last;
    messageServer[row.id] = _ServerRow(row);
    expectedMessageCache[row.id] = row;
    messageKeyGeneration[row.id] = ++_nextGeneration;
    _record(CacheOperationKind.sendMessage, 'messages:${row.id}');
    // P5 also covers the HTTP send's one-row additive persistence.
    if (logicalGeneration['messages:history'] != activeGeneration) {
      _fail('P5', seed, trace, 'model send invalidated history load');
    }
  }

  void _appRestart() {
    for (final load in clinicLoads.where((load) => !load.disposed)) {
      load.disposed = true;
      load.container.dispose();
    }
    logicalGeneration.removeWhere((scope, _) => scope.startsWith('clinic:'));
    _disposeMessageController();
    for (final load in attendanceLoads.where((load) => !load.disposed)) {
      load.disposed = true;
      load.token.invalidate();
    }
    logicalGeneration.remove('attendance');
    _record(CacheOperationKind.appRestart, 'drop volatile state');
  }

  void _disposeMessageController() {
    messageController.dispose();
    for (final load in messageLoads.where((load) => !load.disposed)) {
      load.disposed = true;
    }
    logicalGeneration.remove('messages:history');
    messageController =
        _newMessageController(messageRepository, messageHistory);
  }

  Future<void> _assertAfterEveryStep() async {
    final actualClinic = {
      for (final row in await clinicCache.read(
        tenantId: stateMachineTenant,
        userId: stateMachineClinicCacheUser,
      ))
        row.id: row,
    };
    final actualMessages = Map<String, Message>.of(messageHistory.rows);
    final actualAttendance = await readCachedAttendanceSnapshot(
      database.attendanceDao,
      stateMachineTenant,
      'class',
      'date',
    );

    // P1 (D1): exact reconciliation after complete refresh excludes every
    // tombstoned server row in the refresh's covered scope.
    // P2 (round-B/D2): the same equality retains valid uncovered/partial rows.
    // P3: failure paths are checked against their pre-completion snapshots.
    // P4 (D2/D3): expected generations are per logical scope, so only a newer
    // same-scope load may make a completion disappear.
    // P5 (D3): realtime/send additions update rows without changing that model
    // generation; the next full completion exposes an implementation collision.
    if (!_sameClinicMap(actualClinic, expectedClinicCache)) {
      _fail(
        'P1/P2/P4',
        seed,
        trace,
        'clinic actual=${actualClinic.keys} expected=${expectedClinicCache.keys}',
      );
    }
    if (!_sameMessageMap(actualMessages, expectedMessageCache)) {
      _fail(
        'P1/P2/P4/P5',
        seed,
        trace,
        'messages actual=${actualMessages.keys} '
            'expected=${expectedMessageCache.keys}',
      );
    }
    if (!_sameAttendance(actualAttendance, expectedAttendanceCache)) {
      _fail(
        'P1/P3/P4',
        seed,
        trace,
        'attendance durable state diverged from model',
      );
    }
    final visibleAttendance = overlayPendingAttendanceStatuses(
      studentStatuses: actualAttendance?.studentStatuses ?? const {},
      operations: [if (pendingAttendance != null) pendingAttendance!],
      tenantId: stateMachineTenant,
      userId: stateMachineUser,
      classId: 'class',
      date: 'date',
    );
    final expectedVisibleAttendance = {
      ...?expectedAttendanceCache?.studentStatuses,
      ...expectedPendingAttendance,
    };
    if (!_sameStringMap(visibleAttendance, expectedVisibleAttendance)) {
      _fail(
        'P9',
        seed,
        trace,
        'attendance overlay actual=$visibleAttendance '
            'expected=$expectedVisibleAttendance',
      );
    }

    // P6/P8 are asserted inside every generated real reconnect operation.
    // P7: because all expected state is durable-only, equality after every
    // appRestart/readOfflineView proves volatile state adds nothing on restore.
    if (_executedOperations > _operationBudget) {
      _fail('P8', seed, trace, 'generated operation budget exceeded');
    }
  }

  void _record(CacheOperationKind kind, String detail) {
    trace.add(CacheOperation(kind, detail));
  }

  String get _today => _stateMachineDay();

  String get _yesterday => _stateMachineDay(-1);
}

bool _sameClinicMap(
  Map<String, ClinicVisit> left,
  Map<String, ClinicVisit> right,
) =>
    left.length == right.length &&
    left.entries.every(
      (entry) => right[entry.key]?.complaint == entry.value.complaint,
    );

bool _sameMessageMap(
  Map<String, Message> left,
  Map<String, Message> right,
) =>
    left.length == right.length &&
    left.entries.every(
      (entry) => right[entry.key]?.content == entry.value.content,
    );

bool _sameAttendance(
  AttendanceDailySnapshot? left,
  AttendanceDailySnapshot? right,
) =>
    left?.baseUpdatedAt == right?.baseUpdatedAt &&
    _sameStringMap(left?.studentStatuses, right?.studentStatuses);

bool _sameStringMap(Map<String, String>? left, Map<String, String>? right) {
  if (left == null || right == null) return left == right;
  return left.length == right.length &&
      left.entries.every((entry) => right[entry.key] == entry.value);
}

Future<void> runRandomStateMachineBudget({
  int sequences = 200,
  int operations = 32,
}) async {
  var generatedBackfills = 0;
  var generatedGapProofs = 0;
  var generatedCycleProofs = 0;
  var generatedContinuationProofs = 0;
  var generatedChangingHeadProofs = 0;
  for (var index = 0; index < sequences; index++) {
    final seed = 900000 + index;
    final machine = await _CacheRefreshStateMachine.create(seed);
    try {
      await machine.run(operations);
    } on CachePropertyFailure catch (failure) {
      // ignore: avoid_print
      print('CACHE_STATE_MACHINE_COUNTEREXAMPLE\n$failure');
      rethrow;
    } finally {
      generatedBackfills += machine.generatedBackfillRuns;
      generatedGapProofs += machine.generatedGapProofs;
      generatedCycleProofs += machine.generatedCycleProofs;
      generatedContinuationProofs += machine.generatedContinuationProofs;
      generatedChangingHeadProofs += machine.generatedChangingHeadProofs;
      await machine.close();
    }
  }
  final minimumGapProofs = (sequences + 1) ~/ 2;
  final minimumCycleProofs = sequences ~/ 2;
  if (generatedBackfills < sequences ||
      generatedGapProofs < minimumGapProofs ||
      generatedCycleProofs < minimumCycleProofs ||
      generatedContinuationProofs < minimumGapProofs ||
      generatedChangingHeadProofs < minimumGapProofs) {
    _fail(
      'P6/P8',
      0,
      const [],
      'generated preconditions missing: backfills=$generatedBackfills '
          'gaps=$generatedGapProofs cycles=$generatedCycleProofs '
          'continuations=$generatedContinuationProofs '
          'changingHeads=$generatedChangingHeadProofs',
    );
  }
}
