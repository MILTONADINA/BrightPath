import 'package:drift/drift.dart';

/// FR-018 offline conduct drafts. Rows hold ciphertext only, sealed per
/// principal/tenant/school partition; keys live in platform secure storage.
class ConductDrafts extends Table {
  TextColumn get partitionKey => text()();
  TextColumn get draftId => text()();
  TextColumn get principalId => text()();
  TextColumn get tenantId => text()();
  TextColumn get schoolId => text()();
  TextColumn get intentId => text()();
  IntColumn get schemaVersion => integer()();
  BlobColumn get ciphertext => blob()();
  IntColumn get ciphertextBytes => integer()();
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {partitionKey, draftId};

  @override
  List<Set<Column>> get uniqueKeys => [
        {partitionKey, intentId},
      ];
}
