// ADR-012 F12 — the server-issued capture lease, observed on the client.
//
// NestJS issues the lease at bind, scoped to principal, tenant, school and
// session generation (ADR-012 section 6). These tests prove the device
// observes only a lease for its own partition and generation, that a lease
// the server issued as not active refuses capture, that the provider graph
// refuses capture by default and admits it once a bind lease is observed,
// and that the bind transport sends the generation and hands the response to
// the observer without letting an observer failure fail the bind.

import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/http_native_logout_port.dart';
import 'package:brightpath/core/offline/intent/intent_bind_lease.dart';
import 'package:brightpath/core/offline/intent/intent_capture_lease.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

final _issued = DateTime.utc(2026, 11, 26, 8);

Map<String, Object?> _bindData({
  String state = 'active',
  String principalId = 'teacher-a',
  String? tenantId = 'tenant-1',
  String? schoolId = 'school-1',
  String? generation = 'gen-A',
  Object? issuedAt,
  Object? expiresAt,
  bool omitLease = false,
}) =>
    {
      'sessionId': 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      'revocationCapability': 'opaque',
      if (!omitLease)
        'captureLease': {
          'leaseId': '99999999-9999-4999-8999-999999999999',
          'state': state,
          'principalId': principalId,
          'tenantId': tenantId,
          'schoolId': schoolId,
          'generation': generation,
          'issuedAt': issuedAt ?? _issued.toIso8601String(),
          'expiresAt': expiresAt ??
              (state == 'active'
                  ? _issued.add(const Duration(days: 7)).toIso8601String()
                  : null),
        },
    };

class _Clock {
  DateTime now = _issued;
}

(IntentCaptureLease, _Clock) _lease() {
  final clock = _Clock();
  return (
    IntentCaptureLease(
      store: MemoryCaptureLeaseStore(),
      wallClock: () => clock.now,
    ),
    clock,
  );
}

Future<String?> _observe(IntentCaptureLease lease, Object? data) =>
    observeBindCaptureLease(
      lease: lease,
      bindData: data,
      partition: partitionA,
      generation: 'gen-A',
    );

class _BindAdapter implements HttpClientAdapter {
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    return ResponseBody.fromString(
      jsonEncode({'success': true, 'data': _bindData()}),
      200,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

final _token = 'header.${base64Url.encode(
  utf8.encode(
    jsonEncode({'session_id': '11111111-2222-3333-4444-555555555555'}),
  ),
)}.signature';

void main() {
  test(
      'F12: an active bind lease for this partition and generation admits '
      'capture until the server expiry, never past it', () async {
    final (lease, clock) = _lease();
    expect(await lease.charge(partitionA, 'gen-A'), captureLeaseMissing);
    expect(await _observe(lease, _bindData()), isNull);
    clock.now = _issued.add(const Duration(days: 6));
    expect(await lease.charge(partitionA, 'gen-A'), isNull);
    clock.now = _issued.add(const Duration(days: 7, minutes: 1));
    expect(await lease.charge(partitionA, 'gen-A'), 'LEASE_EXPIRED');
  });

  test('F12: a foreign, stale or malformed bind lease is never observed',
      () async {
    final cases = <String, (Object?, String)>{
      'principal': (
        _bindData(principalId: 'teacher-b'),
        bindLeaseScopeMismatch
      ),
      'tenant': (_bindData(tenantId: 'tenant-2'), bindLeaseScopeMismatch),
      'school': (_bindData(schoolId: 'school-2'), bindLeaseScopeMismatch),
      'generation': (
        _bindData(generation: 'gen-B'),
        bindLeaseGenerationMismatch,
      ),
      'absent': (_bindData(omitLease: true), bindLeaseMissing),
      'not a map': ('lease', bindLeaseMissing),
      'issuedAt': (_bindData(issuedAt: 'not-a-date'), captureLeaseCorrupt),
      'expiry': (
        _bindData(expiresAt: _issued.toIso8601String()),
        captureLeaseCorrupt,
      ),
    };
    for (final MapEntry(key: name, value: (data, reason)) in cases.entries) {
      final (lease, _) = _lease();
      expect(await _observe(lease, data), reason, reason: name);
      expect(
        await lease.charge(partitionA, 'gen-A'),
        captureLeaseMissing,
        reason: '$name must leave no lease',
      );
    }
    final (lease, _) = _lease();
    expect(
      await observeBindCaptureLease(
        lease: lease,
        bindData: _bindData(),
        partition: partitionA,
        generation: null,
      ),
      captureLeaseGenerationUnknown,
    );
    expect(
      await observeBindCaptureLease(
        lease: lease,
        bindData: _bindData(),
        partition: null,
        generation: 'gen-A',
      ),
      bindLeaseScopeMismatch,
    );
    expect(await lease.charge(partitionA, 'gen-A'), captureLeaseMissing);
  });

  test(
      'F12: a lease the server issued as unavailable replaces an earlier '
      'active one, so capture is refused (newest server statement wins)',
      () async {
    final (lease, _) = _lease();
    expect(await _observe(lease, _bindData()), isNull);
    expect(await lease.charge(partitionA, 'gen-A'), isNull);
    expect(
      await _observe(
        lease,
        _bindData(state: 'unavailable', schoolId: null, generation: null),
      ),
      bindLeaseUnavailable,
    );
    expect(await lease.charge(partitionA, 'gen-A'), 'LEASE_UNAVAILABLE');
  });

  test(
      'F12: the provider graph refuses capture by default and admits it '
      'once the bind lease is observed for the current partition', () async {
    final container = ProviderContainer(
      overrides: [
        intentPartitionResolverProvider.overrideWithValue(() => partitionA),
        intentSessionGenerationProvider.overrideWithValue(() async => 'gen-A'),
      ],
    );
    addTearDown(container.dispose);
    final lease = container.read(intentCaptureLeaseProvider);
    expect(await lease.charge(partitionA, 'gen-A'), captureLeaseMissing);
    expect(
      await container.read(intentBindLeaseObserverProvider)(_bindData()),
      isNull,
    );
    expect(
      identical(container.read(intentCaptureLeaseProvider), lease),
      isTrue,
    );
    expect(await lease.charge(partitionA, 'gen-A'), isNull);
    expect(
      await lease.charge(partitionA, 'gen-B'),
      captureLeaseGenerationStale,
    );
  });

  test(
      'F12: bind sends the generation and hands the response to the lease '
      'observer; an observer failure never fails the bind', () async {
    FlutterSecureStorage.setMockInitialValues({});
    final adapter = _BindAdapter();
    Map<String, dynamic>? observed;
    HttpNativeLogoutPort port(
      Future<Object?> Function(Map<String, dynamic>) on,
    ) =>
        HttpNativeLogoutPort(
          baseUrl: 'https://api.example.test',
          storage: appSecureStorage,
          accessToken: () async => _token,
          adapterFactory: () => adapter,
          generation: () async => 'gen-A',
          onBound: on,
        );

    expect(
      await port((data) async => observed = data).bindCurrentSession(),
      isTrue,
    );
    expect(
      adapter.requests.single.data,
      {'protocolVersion': 1, 'generation': 'gen-A'},
    );
    expect(observed?['captureLease'], _bindData()['captureLease']);

    expect(
      await port((_) async => throw StateError('observer down'))
          .bindCurrentSession(),
      isTrue,
    );
  });
}
