import '../../../shared/utils/uuid_validation.dart';
import 'intent_catalogue.dart';
import 'intent_refusal.dart';

/// Members that would turn a record into a generic envelope or let the client
/// choose server-owned scope. Refused with a typed reason even though the
/// allowlist would also refuse them, so the refusal is diagnosable.
const _envelopeKeys = {
  'table',
  'action',
  'method',
  'path',
  'url',
  'endpoint',
  'operation',
  'operation_id',
  'envelope',
  'type',
  'id',
  'tenant_id',
  'school_id',
  'organization_id',
  'user_id',
  'principal_id',
  '_base_updated_at',
  '_version',
  '_tombstone_token',
};

final _credentialKey = RegExp(
  r'(pass(word|wd)?|secret|token|api[_-]?key|authori[sz]ation|bearer|cookie|'
  r'session|credential|private[_-]?key|jwt|refresh)',
  caseSensitive: false,
);

final _credentialValue = RegExp(
  r'(^\s*bearer\s+\S)|(eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.)|'
  r'(\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,})|(-----BEGIN [A-Z ]*PRIVATE KEY)',
  caseSensitive: false,
);

const _entryKeys = {'student_id', 'status'};
const _entryStatuses = {'present', 'absent', 'late', 'excused'};
const _entryLimit = 500;

/// Resolves a caller-supplied operation name against the closed catalogue.
IntentOperationId admitOperation(String raw) {
  final operation = IntentOperationId.fromWireId(raw);
  if (operation != null) return operation;
  // A bare snake_case name is a table, the generic envelope FR-008 retires.
  final reason = RegExp(r'^[a-z_][a-z0-9_]*$').hasMatch(raw)
      ? IntentRefusalReason.arbitraryTable
      : IntentRefusalReason.unknownOperation;
  throw IntentRefusal(reason, raw.length > 64 ? raw.substring(0, 64) : raw);
}

/// Admits the semantic request for [operation] or throws [IntentRefusal].
/// Credential screening runs first and over every nested key and string, so a
/// credential is refused even when it hides inside an allowlisted member.
/// Null members are dropped: the backend treats absent and null alike and the
/// digest must be computed over exactly what is sent.
Map<String, Object?> admitPayload(
  IntentOperationId operation,
  Map<String, Object?> payload,
) {
  _screenCredentials(payload);
  for (final key in payload.keys) {
    if (_envelopeKeys.contains(key)) {
      throw IntentRefusal(IntentRefusalReason.actionEnvelope, key);
    }
  }
  final admitted = <String, Object?>{};
  for (final entry in payload.entries) {
    if (entry.value == null) continue;
    if (!operation.payloadKeys.contains(entry.key)) {
      throw IntentRefusal(IntentRefusalReason.unsupportedPayload, entry.key);
    }
    admitted[entry.key] = _admitValue(entry.key, entry.value!);
  }
  for (final key in operation.requiredKeys) {
    if (!admitted.containsKey(key)) {
      throw IntentRefusal(IntentRefusalReason.missingRequiredField, key);
    }
  }
  return admitted;
}

/// Record and dependency ids are canonical UUIDs; anything else is a poison
/// record the server would refuse on every replay.
void admitIdentifiers(String recordId, List<String> dependencies) {
  if (!isUuid(recordId)) {
    throw const IntentRefusal(
      IntentRefusalReason.invalidIdentifier,
      'record_id',
    );
  }
  if (dependencies.length > 100 ||
      dependencies.toSet().length != dependencies.length) {
    throw const IntentRefusal(
      IntentRefusalReason.invalidIdentifier,
      'dependencies',
    );
  }
  for (final dependency in dependencies) {
    if (!isUuid(dependency)) {
      throw const IntentRefusal(
        IntentRefusalReason.invalidIdentifier,
        'dependencies',
      );
    }
  }
}

/// `base_version` is an ISO-8601 server instant (strict on the backend).
void admitBaseVersion(String? baseVersion) {
  if (baseVersion == null) return;
  if (DateTime.tryParse(baseVersion) == null || !baseVersion.contains('T')) {
    throw const IntentRefusal(
      IntentRefusalReason.unsupportedPayload,
      'base_version',
    );
  }
}

Object _admitValue(String key, Object value) {
  if (key == 'entries') return _admitEntries(value);
  if (value is String || value is bool || value is int) return value;
  if (value is double) {
    if (value.isNaN || value.isInfinite) {
      throw IntentRefusal(IntentRefusalReason.unsupportedPayload, key);
    }
    return value;
  }
  throw IntentRefusal(IntentRefusalReason.unsupportedPayload, key);
}

List<Map<String, Object?>> _admitEntries(Object value) {
  if (value is! List || value.length > _entryLimit) {
    throw const IntentRefusal(
      IntentRefusalReason.unsupportedPayload,
      'entries',
    );
  }
  return [
    for (final entry in value)
      if (entry is Map &&
          entry.length == _entryKeys.length &&
          entry.keys.every(_entryKeys.contains) &&
          entry['student_id'] is String &&
          isUuid(entry['student_id'] as String) &&
          _entryStatuses.contains(entry['status']))
        {'student_id': entry['student_id'], 'status': entry['status']}
      else
        throw const IntentRefusal(
          IntentRefusalReason.unsupportedPayload,
          'entries',
        ),
  ];
}

void _screenCredentials(Object? value, [String key = '']) {
  if (key.isNotEmpty && _credentialKey.hasMatch(key)) {
    throw IntentRefusal(IntentRefusalReason.credentialField, key);
  }
  if (value is String && _credentialValue.hasMatch(value)) {
    throw IntentRefusal(IntentRefusalReason.credentialField, key);
  }
  if (value is Map) {
    for (final entry in value.entries) {
      _screenCredentials(entry.value, '${entry.key}');
    }
  } else if (value is List) {
    for (final item in value) {
      _screenCredentials(item, key);
    }
  }
}
