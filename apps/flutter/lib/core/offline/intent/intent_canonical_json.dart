import 'dart:convert';

import 'package:crypto/crypto.dart';

/// Canonical JSON identical to `backend/src/sync/sync-operation-digest.helper.ts`
/// (`canonicalJson`): object keys sorted by UTF-16 code unit, null members
/// kept, members absent from the map omitted, and every scalar rendered
/// exactly as ECMAScript `JSON.stringify` renders it. The semantic digest is
/// computed once at authoring time and stored with the intent, so a restart
/// never recomputes it from a re-serialised payload (FR-008).
String canonicalJson(Object? value) {
  if (value == null) return 'null';
  if (value is bool) return value ? 'true' : 'false';
  if (value is int) return value.toString();
  if (value is double) return _canonicalDouble(value);
  if (value is String) return _quote(value);
  if (value is List) return '[${value.map(canonicalJson).join(',')}]';
  if (value is Map) {
    final keys = value.keys.map((key) {
      if (key is! String) {
        throw ArgumentError.value(key, 'key', 'canonical JSON keys are text');
      }
      return key;
    }).toList()
      ..sort();
    final members = [
      for (final key in keys) '${_quote(key)}:${canonicalJson(value[key])}',
    ];
    return '{${members.join(',')}}';
  }
  throw ArgumentError.value(value, 'value', 'not a JSON value');
}

/// Lowercase sha256 hex over the canonical {operation_id, record_id, payload}
/// tuple, the exact shape the backend verifies before any write.
String intentSemanticDigest({
  required String operationId,
  required String recordId,
  required Map<String, Object?> payload,
}) {
  final canonical = canonicalJson({
    'operation_id': operationId,
    'record_id': recordId,
    'payload': payload,
  });
  return sha256.convert(utf8.encode(canonical)).toString();
}

String _canonicalDouble(double value) {
  if (value.isNaN || value.isInfinite) {
    // JSON.stringify would emit `null`; an authored mark is never non-finite,
    // so refusing keeps the digest honest instead of silently changing data.
    throw ArgumentError.value(value, 'value', 'non-finite number');
  }
  if (value == value.truncateToDouble() && value.abs() < 1e21) {
    return value.toInt().toString();
  }
  return value.toString();
}

String _quote(String input) {
  final out = StringBuffer('"');
  final units = input.codeUnits;
  for (var i = 0; i < units.length; i++) {
    final unit = units[i];
    switch (unit) {
      case 0x22:
        out.write(r'\"');
      case 0x5c:
        out.write(r'\\');
      case 0x08:
        out.write(r'\b');
      case 0x0c:
        out.write(r'\f');
      case 0x0a:
        out.write(r'\n');
      case 0x0d:
        out.write(r'\r');
      case 0x09:
        out.write(r'\t');
      default:
        if (unit < 0x20 || _isLoneSurrogate(units, i)) {
          out.write(r'\u');
          out.write(unit.toRadixString(16).padLeft(4, '0'));
        } else {
          out.writeCharCode(unit);
        }
    }
  }
  out.write('"');
  return out.toString();
}

bool _isLoneSurrogate(List<int> units, int i) {
  final unit = units[i];
  if (unit >= 0xd800 && unit <= 0xdbff) {
    return i + 1 >= units.length ||
        units[i + 1] < 0xdc00 ||
        units[i + 1] > 0xdfff;
  }
  if (unit >= 0xdc00 && unit <= 0xdfff) {
    return i == 0 || units[i - 1] < 0xd800 || units[i - 1] > 0xdbff;
  }
  return false;
}
