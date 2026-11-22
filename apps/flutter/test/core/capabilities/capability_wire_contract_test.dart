// Contract guard for the one hand-written capability wire contract.
//
// Repo rule 9 and `apps/flutter/AGENTS.md` make the backend OpenAPI contract
// the single source of truth, but the generated `brightpath_mobile_api`
// projection still has no `GET /me/capabilities` operation, and generated code
// must never be hand-edited. So `ApiCapabilityProjectionSource` carries that
// one path and its three query names itself, and this test pins them to
// `backend/openapi.json`:
//
// * a renamed path, cursor, limit or surface parameter fails here instead of
//   quietly freezing every capability-gated native destination behind a
//   generic `malformed` reason code;
// * a new or repurposed parameter on the operation fails here too, because the
//   adapter sends exactly the three names it declares.
//
// The request-shape half of the same contract (method, URI, header, emitted
// values) is asserted in `capability_projection_source_test.dart`.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/api/api_endpoint.dart';
import 'package:brightpath/core/capabilities/capability_projection_parser.dart';
import 'package:brightpath/core/capabilities/capability_projection_source.dart';
import 'package:flutter_test/flutter_test.dart';

/// The absolute path the authenticated client actually requests: the app's
/// base URL already carries the `/api/v1` prefix, so the adapter's relative
/// path is appended exactly as Dio appends it.
String _requestedPath() =>
    Uri.parse('${configuredApiBaseUrl()}${ApiCapabilityProjectionSource.path}')
        .normalizePath()
        .path;

File _openapiFile() {
  var dir = Directory.current.absolute;
  while (true) {
    final candidate = File('${dir.path}/backend/openapi.json');
    if (candidate.existsSync()) return candidate;
    final parent = dir.parent;
    if (parent.path == dir.path) break;
    dir = parent;
  }
  fail(
    'backend/openapi.json was not found above ${Directory.current.path}, so '
    'the hand-written capability wire contract cannot be verified.',
  );
}

Map<String, Object?> _capabilitiesOperation() {
  final spec = jsonDecode(_openapiFile().readAsStringSync());
  final paths =
      (spec as Map<String, Object?>)['paths'] as Map<String, Object?>;
  final path = _requestedPath();
  final item = paths[path];
  expect(
    item,
    isA<Map<String, Object?>>(),
    reason: 'backend/openapi.json no longer declares $path',
  );
  final get = (item as Map<String, Object?>)['get'];
  expect(
    get,
    isA<Map<String, Object?>>(),
    reason: 'backend/openapi.json no longer declares GET $path',
  );
  return get as Map<String, Object?>;
}

List<Map<String, Object?>> _queryParameters(Map<String, Object?> operation) {
  final parameters = operation['parameters'] as List<Object?>;
  return [
    for (final parameter in parameters)
      if (parameter is Map<String, Object?> && parameter['in'] == 'query')
        parameter,
  ];
}

Map<String, Object?> _queryParameter(
  Map<String, Object?> operation,
  String name,
) {
  final matches =
      _queryParameters(operation).where((parameter) => parameter['name'] == name);
  expect(
    matches,
    hasLength(1),
    reason: 'backend/openapi.json must declare exactly one query parameter '
        '"$name"',
  );
  return matches.single;
}

Map<String, Object?> _schema(Map<String, Object?> parameter) {
  final schema = parameter['schema'];
  expect(schema, isA<Map<String, Object?>>());
  return schema as Map<String, Object?>;
}

void main() {
  test(
    'contract: the capability read targets the OpenAPI path with the '
    'declared query parameters',
    () {
    final operation = _capabilitiesOperation();
    final declared = {
      for (final parameter in _queryParameters(operation))
        parameter['name'] as String?,
    };

    expect(
      declared,
      {
        ApiCapabilityProjectionSource.surfaceParameter,
        ApiCapabilityProjectionSource.limitParameter,
        ApiCapabilityProjectionSource.afterParameter,
      },
      reason: 'the adapter sends exactly these query parameter names',
    );
  });

  test(
    'contract: the surface parameter still accepts the native value the '
    'adapter sends',
    () {
    final operation = _capabilitiesOperation();
    final surface = _queryParameter(
      operation,
      ApiCapabilityProjectionSource.surfaceParameter,
    );

    expect(surface['required'], isTrue);
    expect(
      _schema(surface)['enum'],
      contains(CapabilityProjectionParser.nativeSurface),
    );
  });

  test('contract: the limit parameter bounds still match the adapter cap', () {
    final operation = _capabilitiesOperation();
    final schema = _schema(
      _queryParameter(operation, ApiCapabilityProjectionSource.limitParameter),
    );

    expect(schema['minimum'], 1);
    expect(schema['maximum'], ApiCapabilityProjectionSource.maxPageLimit);
  });

  test('contract: the cursor parameter is still an opaque string', () {
    final operation = _capabilitiesOperation();
    final schema = _schema(
      _queryParameter(operation, ApiCapabilityProjectionSource.afterParameter),
    );

    expect(schema['type'], 'string');
  });
}
