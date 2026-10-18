const _requiredNumericFields = <String>[
  'totalStudents',
  'activeStudents',
  'totalStaff',
  'totalClasses',
  'passRate',
  'pendingInvites',
];

const _optionalNumericFields = <String>[
  'collectionRate',
];

const _nullableNumericFields = <String>['attendanceRate'];
final _canonicalMoney = RegExp(r'^(?:0|[1-9]\d*)\.\d{2}$');

/// Decodes the management dashboard response without inventing measurements.
///
/// The backend always returns every non-financial metric as a number. Returning
/// an empty map for a malformed response made the stat cards present real-looking
/// zeroes, so a contract failure must remain an error for the screen's retry UI.
Map<String, dynamic> decodeDashboardStats(dynamic body) {
  final envelope = _jsonObject(body, 'dashboard response');
  final dynamic payload;
  if (envelope.containsKey('success')) {
    if (envelope['success'] != true) {
      throw const FormatException('Dashboard response was not successful');
    }
    payload = envelope['data'];
  } else if (envelope.keys.length == 1 && envelope.containsKey('data')) {
    payload = envelope['data'];
  } else {
    // Retain support for direct service fixtures while validating the exact
    // metric contract just as strictly as the production response envelope.
    payload = envelope;
  }

  final stats = _jsonObject(payload, 'dashboard stats');
  for (final field in _requiredNumericFields) {
    _requireFiniteNumber(stats, field, required: true);
  }
  for (final field in _optionalNumericFields) {
    _requireFiniteNumber(stats, field, required: false);
  }
  if (stats.containsKey('revenue')) {
    final revenue = stats['revenue'];
    if (revenue is! String || !_canonicalMoney.hasMatch(revenue)) {
      throw const FormatException(
        'Dashboard stat revenue must be an exact decimal string',
      );
    }
  }
  for (final field in _nullableNumericFields) {
    if (!stats.containsKey(field)) {
      throw FormatException('Dashboard stats missing $field');
    }
    if (stats[field] != null) {
      _requireFiniteNumber(stats, field, required: true);
    }
  }
  return stats;
}

Map<String, dynamic> _jsonObject(dynamic value, String label) {
  if (value is! Map) throw FormatException('$label must be an object');
  final result = <String, dynamic>{};
  for (final entry in value.entries) {
    if (entry.key is! String) {
      throw FormatException('$label contains a non-string key');
    }
    result[entry.key as String] = entry.value;
  }
  return result;
}

void _requireFiniteNumber(
  Map<String, dynamic> stats,
  String field, {
  required bool required,
}) {
  if (!stats.containsKey(field)) {
    if (required) throw FormatException('Dashboard stats missing $field');
    return;
  }
  final value = stats[field];
  if (value is! num || !value.isFinite) {
    throw FormatException('Dashboard stat $field must be numeric');
  }
}
