/// UUID format validation shared by save services and pickers.
library;

final RegExp _uuidPattern = RegExp(
  r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}'
  r'-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
);

/// True when [value] is a canonical 36-char hyphenated UUID.
///
/// The backend validates ids with class-validator's `@IsUUID()` — both on the
/// direct POST DTOs and on the offline `/sync/record/:table` replay DTOs. A
/// non-UUID id is therefore rejected with a 400 on EVERY replay attempt: a
/// poison op that is retried until it is silently evicted, losing the record
/// after the user was told it saved. Callers must verify ids with this before
/// enqueueing an offline operation.
bool isUuid(String value) => _uuidPattern.hasMatch(value);
