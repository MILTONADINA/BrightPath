// integration_test/helpers/adr012_device_support.dart
//
// ADR-012 device tier (D1, D2, D3, D5, D6) shared harness. Not a test file.
//
// Real on the device: the Android Keystore-backed flutter_secure_storage under
// the shared appSecureStorage policy, the NativeSessionAuthority and its
// NativeSessionEntryWriter, the cross-isolate NativeSessionLock, the
// install-marker purge, the SQLCipher Drift store opened by AppDatabase.open()
// with its Keystore-held key, the Drift sync queue, the WorkManager drain
// function runQueueFlush and NativeLogout.
//
// Fake: the provider token endpoint (an in-process Dio adapter: the emulator
// has no trusted route to a provider and no synthetic account is read here)
// and the NestJS backend (a recording ApiClient). Every token is synthetic and
// is generated per run; none is ever printed.

import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

/// Synthetic material for one run. Tokens are random per process and never
/// leave the device except through the scans below (which report key names,
/// file paths and counts only).
class SyntheticTokens {
  SyntheticTokens._(this.nonce);

  factory SyntheticTokens() {
    final r = Random.secure();
    final nonce = List.generate(12, (_) => r.nextInt(36).toRadixString(36));
    return SyntheticTokens._(nonce.join());
  }

  /// The same synthetic material in a later process of the same run.
  factory SyntheticTokens.fromNonce(String nonce) => SyntheticTokens._(nonce);

  final String nonce;

  /// A JWT-shaped access token (HS256 header, random signature).
  String access(String sub, int n) {
    String b64(Object o) =>
        base64Url.encode(utf8.encode(jsonEncode(o))).replaceAll('=', '');
    final bytes = List<int>.generate(
      32,
      (i) => (i * 31 + n + nonce.length) % 256,
    );
    final sig = base64Url.encode(bytes).replaceAll('=', '');
    return '${b64({'alg': 'HS256', 'typ': 'JWT'})}.'
        '${b64({'sub': sub, 'n': n, 'run': nonce, 'exp': 4102444800})}.$sig';
  }

  /// Opaque provider refresh token (GoTrue issues short random strings).
  String refresh(String who, int n) => 'bpdevrt$who$n$nonce';
}

final jwtShape =
    RegExp(r'eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*');

/// Provider token endpoint fake. [rotations] maps a live refresh token to the
/// (access, refresh) pair it rotates into; a spent or unknown token gets the
/// GoTrue reuse answer (400 refresh_token_not_found).
class FakeProvider implements HttpClientAdapter {
  FakeProvider(this.rotations, {this.beforeReply});

  final Map<String, (String, String)> rotations;
  final Future<void> Function(String spent)? beforeReply;
  final List<String> presented = [];
  int get calls => presented.length;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final body = options.data;
    final token = body is Map ? body['refresh_token'] as String? : null;
    presented.add(token ?? '');
    final next = token == null ? null : rotations.remove(token);
    if (next == null) {
      return _json(400, {'code': 'refresh_token_not_found'});
    }
    await beforeReply?.call(token!);
    return _json(200, {
      'access_token': next.$1,
      'refresh_token': next.$2,
      'token_type': 'bearer',
      'expires_in': 3600,
      'expires_at': 4102444800,
    });
  }

  static ResponseBody _json(int status, Object body) => ResponseBody.fromString(
        jsonEncode(body),
        status,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );
}

/// The authority over the REAL appSecureStorage, background (no-SDK) path.
/// D1-D3/D5/D6 run on the test factory's fixed TEE key-level stand-in; only
/// phase d4 builds its authority with the real PlatformKeyHardwareProbe.
NativeSessionAuthority deviceAuthority(FakeProvider provider) =>
    NativeSessionAuthority(
      appSecureStorage,
      activation: NativeCustodyActivation.enabledForTesting,
      authClient: () => null,
      refresher: NativeSessionRefresh(
        appSecureStorage,
        authClient: () => null,
        transport: Dio()..httpClientAdapter = provider,
      ),
    );

Session syntheticSession(String userId, String access, String refresh) =>
    Session(
      accessToken: access,
      refreshToken: refresh,
      tokenType: 'bearer',
      expiresIn: 3600,
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-11-27T00:00:00Z',
      ),
    );

/// The sign-in ceremony as the SDK drives it: the authority opens the
/// ceremony, the SDK persists the full session through the gated adapter
/// (which stores only the refresh-only form under a new generation), then the
/// session is handed to the authority in memory and the sync fence is set.
Future<void> deviceSignIn(
  NativeSessionAuthority authority, {
  required String userId,
  required String tenantId,
  required String access,
  required String refresh,
}) async {
  final session = syntheticSession(userId, access, refresh);
  authority.sdkBridge.beginSignIn();
  await authority.sdkBridge.persistFromSdk(jsonEncode(session.toJson()));
  authority.adoptSession(session);
  await writeSyncSessionUserFence(appSecureStorage, userId);
  await writeSyncSessionTenantFence(appSecureStorage, tenantId);
}

/// NestJS boundary fake: records POSTs, or fails like an offline network.
class RecordingApi extends ApiClient {
  RecordingApi({this.offline = false});

  final bool offline;
  final posts = <String>[];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    if (offline) {
      throw DioException.connectionError(
        requestOptions: RequestOptions(path: path),
        reason: 'device test: network unreachable',
      );
    }
    posts.add(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

/// Everything at rest the app can see, scanned for credentials.
/// [violations] are BrightPath custody failures; [thirdParty] are JWT-shaped
/// credentials a bundled SDK keeps at rest. D1 fails on either.
class CustodyScan {
  CustodyScan(
    this.secureKeys,
    this.violations,
    this.filesScanned,
    this.thirdParty,
  );
  final List<String> secureKeys;
  final List<String> violations;
  final int filesScanned;
  final List<String> thirdParty;

  String get summary =>
      'secure_keys=${secureKeys.length} files_scanned=$filesScanned '
      'brightpath_violations=${violations.length} '
      'third_party_sdk_jwt_files=${thirdParty.length}';
}

/// The app's whole data directory. Android: the parent of the support
/// directory (`/data/data/<pkg>`). iOS: the sandbox container root, two levels
/// up from `Library/Application Support`, so Documents/ (the Drift file),
/// Library/ and tmp/ are all scanned.
Future<Directory> appDataDirectory() async => Platform.isIOS
    ? (await getApplicationSupportDirectory()).parent.parent
    : (await getApplicationSupportDirectory()).parent;

/// D1: dump secure storage (decrypted through the Keystore), shared
/// preferences and every file in the app data directory. [liveRefresh] is the
/// only refresh token allowed, and only inside the designated entry; every
/// token in [allTokens] anywhere else is a violation, as is any JWT-shaped
/// string other than the exact placeholder inside the designated entry.
Future<CustodyScan> scanCustody({
  required String persistKey,
  required String? liveRefresh,
  required Iterable<String> allTokens,
}) async {
  final violations = <String>[];
  final thirdParty = <String>[];
  final secure = await appSecureStorage.readAll();
  for (final entry in secure.entries) {
    final designated = entry.key == persistKey;
    for (final m in jwtShape.allMatches(entry.value)) {
      final ok = designated && m.group(0) == refreshOnlyAccessPlaceholder;
      if (!ok) violations.add('jwt-shaped value in secure entry ${entry.key}');
    }
    for (final t in allTokens) {
      if (!entry.value.contains(t)) continue;
      if (!(designated && t == liveRefresh)) {
        violations.add('synthetic token in secure entry ${entry.key}');
      }
    }
  }
  if (liveRefresh != null &&
      !(secure[persistKey] ?? '').contains(liveRefresh)) {
    violations.add('live refresh token missing from the designated entry');
  }
  final prefs = await SharedPreferences.getInstance();
  await prefs.reload();
  for (final key in prefs.getKeys()) {
    final value = '${prefs.get(key)}';
    if (jwtShape.hasMatch(value) || allTokens.any(value.contains)) {
      violations.add('credential in shared preference $key');
    }
  }
  final root = await appDataDirectory();
  var files = 0;
  await for (final e in root.list(recursive: true, followLinks: false)) {
    if (e is! File) continue;
    final int length;
    try {
      length = await e.length();
    } on FileSystemException {
      continue;
    }
    if (length > 64 * 1024 * 1024) continue;
    if (e.path.contains(debugKernelAssets)) continue;
    files++;
    final text = latin1.decode(await e.readAsBytes(), allowInvalid: true);
    final rel = e.path.substring(root.path.length);
    final hits = [
      if (jwtShape.hasMatch(text)) 'jwt-shaped bytes in $rel',
      if (allTokens.any(text.contains)) 'token bytes in $rel',
    ];
    (rel.contains(firebaseInstallationFile) ? thirdParty : violations)
        .addAll(hits);
  }
  return CustodyScan(
    secure.keys.toList()..sort(),
    violations,
    files,
    thirdParty,
  );
}

/// Firebase Installations (pulled in by firebase_messaging) persists its own
/// installation auth token (a JWT) and refresh token in plaintext under
/// no_backup/. It is not the provider session, but D1 fails on ANY JWT-shaped
/// string outside the one entry, so it is reported as its own violation class.
const firebaseInstallationFile = '/no_backup/PersistedInstallation';

/// Debug (JIT) builds extract the app's compiled Dart kernel here. It is
/// program code (it contains source literals such as the placeholder
/// constant), not stored data, and is absent from profile/release builds.
const debugKernelAssets = '/app_flutter/flutter_assets/';

/// Persist phase-to-phase state that is NOT a credential (the run nonce and
/// the token sequence numbers), so a later process can regenerate the exact
/// synthetic tokens and search for them. Stored in the app cache directory.
Future<File> phaseStateFile() async =>
    File('${(await getApplicationCacheDirectory()).path}/adr012_phase.json');

Future<void> savePhaseState(Map<String, Object?> state) async =>
    (await phaseStateFile()).writeAsString(jsonEncode(state), flush: true);

Future<Map<String, Object?>> loadPhaseState() async {
  final file = await phaseStateFile();
  if (!await file.exists()) return {};
  final decoded = jsonDecode(await file.readAsString()) as Map;
  return Map<String, Object?>.from(decoded);
}

/// Phase line for the host log: no credential, no identifier beyond fixtures.
void phaseLine(String phase, String detail) =>
    debugPrint('ADR012-DEVICE $phase $detail');

/// The line the iOS Simulator runner waits for before `simctl terminate`.
const iosHostKillMarker = 'provider rotated; host kill before persist';

/// D2 on iOS: the app does not kill itself (on the Simulator the Android
/// self-SIGKILL left the process running). It announces the window between
/// rotate and persist and waits there for the host's `xcrun simctl terminate`;
/// if no kill comes, the phase continues and fails as on Android.
Future<void> iosHostKillWindow() async {
  phaseLine('d2-rotate-kill', iosHostKillMarker);
  await Future<void>.delayed(const Duration(seconds: 120));
}
