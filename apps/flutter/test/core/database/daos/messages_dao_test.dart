// test/core/database/daos/messages_dao_test.dart
//
// Integration tests for MessagesDao using an in-memory SQLite database.

import 'dart:convert';
import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';

AppDatabase _openDb() => AppDatabase(NativeDatabase.memory());

CachedMessagesCompanion _msg({
  required String id,
  String tenantId = 'tenant-1',
  Map<String, dynamic>? data,
  bool locallyModified = false,
}) =>
    CachedMessagesCompanion(
      id: Value(id),
      data: Value(jsonEncode(data ?? {'body': 'Hello'})),
      tenantId: Value(tenantId),
      locallyModified: Value(locallyModified),
    );

void main() {
  late AppDatabase db;

  setUp(() {
    db = _openDb();
  });

  tearDown(() async {
    await db.close();
  });

  group('MessagesDao', () {
    test('getAllForTenant returns empty list initially', () async {
      final result = await db.messagesDao.getAllForTenant('tenant-1');
      expect(result, isEmpty);
    });

    test('upsertFromApi inserts records', () async {
      await db.messagesDao.upsertFromApi([
        _msg(id: 'm1'),
        _msg(id: 'm2'),
      ]);

      final result = await db.messagesDao.getAllForTenant('tenant-1');
      expect(result.length, 2);
    });

    test('getAllForTenant filters by tenantId', () async {
      await db.messagesDao.upsertFromApi([
        _msg(id: 'm1', tenantId: 'tenant-1'),
        _msg(id: 'm2', tenantId: 'tenant-2'),
      ]);

      final result = await db.messagesDao.getAllForTenant('tenant-1');
      expect(result.length, 1);
      expect(result.first.id, 'm1');
    });

    test('getAllForTenant orders by id', () async {
      await db.messagesDao.upsertFromApi([
        _msg(id: 'c3'),
        _msg(id: 'a1'),
        _msg(id: 'b2'),
      ]);

      final result = await db.messagesDao.getAllForTenant('tenant-1');
      expect(result.map((r) => r.id).toList(), ['a1', 'b2', 'c3']);
    });

    test('getLocallyModified returns only dirty records', () async {
      await db.messagesDao.upsertFromApi([
        _msg(id: 'm1', locallyModified: false),
        _msg(id: 'm2', locallyModified: true),
      ]);

      final dirty = await db.messagesDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.id, 'm2');
    });

    test('markLocallyModified sets dirty flag and clears syncedAt', () async {
      await db.messagesDao.upsertFromApi([_msg(id: 'm1')]);
      await db.messagesDao.markLocallyModified('m1');

      final dirty = await db.messagesDao.getLocallyModified();
      expect(dirty.length, 1);
      expect(dirty.first.syncedAt, isNull);
    });

    test('markAsSynced clears dirty flag', () async {
      await db.messagesDao.upsertFromApi([
        _msg(id: 'm1', locallyModified: true),
        _msg(id: 'm2', locallyModified: true),
      ]);

      await db.messagesDao.markAsSynced(['m1', 'm2']);

      final rows = await db.messagesDao.getAllForTenant('tenant-1');
      for (final row in rows) {
        expect(row.locallyModified, isFalse);
        expect(row.syncedAt, isNotNull);
      }
    });

    test('deleteById removes record', () async {
      await db.messagesDao.upsertFromApi([_msg(id: 'm1'), _msg(id: 'm2')]);

      final deleted = await db.messagesDao.deleteById('m1');
      expect(deleted, 1);

      final remaining = await db.messagesDao.getAllForTenant('tenant-1');
      expect(remaining.length, 1);
      expect(remaining.first.id, 'm2');
    });

    group('getUnread', () {
      test('returns messages where isRead is false (bool)', () async {
        await db.messagesDao.upsertFromApi([
          _msg(id: 'm1', data: {'isRead': false}),
          _msg(id: 'm2', data: {'isRead': true}),
          _msg(id: 'm3', data: {'isRead': false}),
        ]);

        final unread = await db.messagesDao.getUnread('tenant-1');
        expect(unread.length, 2);
        expect(unread.map((m) => m.id).toSet(), {'m1', 'm3'});
      });

      test('returns messages where is_read is false', () async {
        await db.messagesDao.upsertFromApi([
          _msg(id: 'm1', data: {'is_read': false}),
          _msg(id: 'm2', data: {'is_read': true}),
        ]);

        final unread = await db.messagesDao.getUnread('tenant-1');
        expect(unread.length, 1);
        expect(unread.first.id, 'm1');
      });

      test('treats missing isRead field as unread', () async {
        await db.messagesDao.upsertFromApi([
          _msg(id: 'm1', data: {'body': 'no read field'}),
        ]);

        final unread = await db.messagesDao.getUnread('tenant-1');
        expect(unread.length, 1);
      });

      test('returns empty list when all messages are read', () async {
        await db.messagesDao.upsertFromApi([
          _msg(id: 'm1', data: {'isRead': true}),
          _msg(id: 'm2', data: {'is_read': true}),
        ]);

        final unread = await db.messagesDao.getUnread('tenant-1');
        expect(unread, isEmpty);
      });
    });

    test('watchAllForTenant emits updates', () async {
      final stream = db.messagesDao.watchAllForTenant('tenant-1');

      final initial = await stream.first;
      expect(initial, isEmpty);

      await db.messagesDao.upsertFromApi([_msg(id: 'm1')]);
      final updated = await stream.first;
      expect(updated.length, 1);
    });
  });
}
