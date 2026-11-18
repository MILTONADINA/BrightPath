import '../../../core/api/api_client.dart';
import 'security_error_code.dart';

/// Optional identity fields the backend accepts ONLY when the school's entry
/// procedure names them (BP-SECURITY-VISITOR-ENTRY-001). The form never shows
/// one until the server says the procedure requires it.
const visitorProcedureFields = ['id_document_number', 'phone', 'email'];

const visitorFieldLabels = {
  'id_document_number': 'ID document number',
  'phone': 'Phone number',
  'email': 'Email address',
};

/// Typed result of a visitor-entry registration.
sealed class VisitorEntryResult {
  const VisitorEntryResult();
}

class VisitorEntryRecorded extends VisitorEntryResult {
  const VisitorEntryRecorded();
}

/// The procedure requires [fields] that were not supplied.
class VisitorEntryIdentityRequired extends VisitorEntryResult {
  final List<String> fields;
  const VisitorEntryIdentityRequired(this.fields);
}

/// The procedure does not permit [fields]; they must be removed.
class VisitorEntryFieldNotPermitted extends VisitorEntryResult {
  final List<String> fields;
  const VisitorEntryFieldNotPermitted(this.fields);
}

/// The school has no entry procedure: nothing is collected.
class VisitorEntryProcedureUnconfigured extends VisitorEntryResult {
  const VisitorEntryProcedureUnconfigured();
}

/// Network or backend unavailable: online-only, nothing queued (FR-008).
class VisitorEntryUnavailable extends VisitorEntryResult {
  const VisitorEntryUnavailable();
}

class VisitorEntryRefused extends VisitorEntryResult {
  final String? code;
  const VisitorEntryRefused(this.code);
}

/// POST /security-ops/visitor-entries. Online-only by spec: a visitor entry is
/// never placed in the offline outbox.
class VisitorEntryApi {
  final ApiClient _api;

  const VisitorEntryApi(this._api);

  /// [id] is the client intent id, reused when the officer resubmits the same
  /// entry (for example after adding a procedure-required field).
  Future<VisitorEntryResult> register({
    required String id,
    required String visitorName,
    required String purpose,
    String? hostName,
    Map<String, String> procedureFields = const {},
  }) async {
    final body = <String, dynamic>{
      'id': id,
      'visitor_name': visitorName.trim(),
      'purpose': purpose.trim(),
      if (hostName != null && hostName.trim().isNotEmpty)
        'host_name': hostName.trim(),
      for (final entry in procedureFields.entries)
        if (visitorProcedureFields.contains(entry.key) &&
            entry.value.trim().isNotEmpty)
          entry.key: entry.value.trim(),
    };
    try {
      await _api.post<dynamic>('/security-ops/visitor-entries', data: body);
      return const VisitorEntryRecorded();
    } catch (error) {
      return classifyVisitorEntryError(error);
    }
  }
}

List<String> _fields(Map<String, dynamic> details) {
  final raw = details['fields'];
  if (raw is! List) return const [];
  return [
    for (final f in raw)
      if (visitorProcedureFields.contains('$f')) '$f',
  ];
}

/// Maps a refusal to a typed result by `code`.
VisitorEntryResult classifyVisitorEntryError(Object error) {
  if (isSecurityBackendUnavailable(error)) {
    return const VisitorEntryUnavailable();
  }
  final api = SecurityApiError.from(error);
  if (api == null) throw error;
  return switch (api.code) {
    'SECURITY.VISITOR.IDENTITY_REQUIRED' => VisitorEntryIdentityRequired(
      _fields(api.details),
    ),
    'SECURITY.VISITOR.FIELD_NOT_PERMITTED' => VisitorEntryFieldNotPermitted(
      _fields(api.details),
    ),
    'SECURITY.VISITOR.PROCEDURE_UNCONFIGURED' =>
      const VisitorEntryProcedureUnconfigured(),
    _ => VisitorEntryRefused(api.code),
  };
}
