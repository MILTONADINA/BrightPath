import 'package:drift/drift.dart';

/// Process-independent serialization point for the secure-storage sync queue.
///
/// The queue itself remains encrypted in platform secure storage. Updating this
/// singleton row inside a SQLite write transaction makes SQLite own the lock,
/// so Android can tear down a WorkManager Flutter engine without leaving a
/// process-global Dart coordinator behind.
class SyncQueueMutexes extends Table {
  TextColumn get id => text()();
  IntColumn get generation => integer().withDefault(const Constant(0))();

  @override
  Set<Column> get primaryKey => {id};
}

/// FR-007: the only durable upload state a native client keeps — the opaque,
/// non-authorizing reservation reference issued by NestJS and the acknowledged
/// byte offset, bound to the creating principal so a sign-out or tenant/
/// principal switch purges it. There is deliberately NO column that can hold a
/// URL, token, header or path.
class FileUploadCheckpoints extends Table {
  /// Opaque, non-authorizing reservation reference issued by NestJS.
  TextColumn get reservationRef => text().withLength(min: 43, max: 43)();

  /// Byte offset the server acknowledged (or the client durably transferred).
  IntColumn get acknowledgedOffset =>
      integer().withDefault(const Constant(0))();

  /// Principal binding, so a tenant/principal switch purges the checkpoint.
  TextColumn get tenantId => text()();
  TextColumn get principalId => text()();

  DateTimeColumn get updatedAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {reservationRef};
}
