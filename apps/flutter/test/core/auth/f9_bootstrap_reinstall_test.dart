// ADR-012 section 3 / F9: exercise production critical startup, not just the
// purge helper. Only the platform keychain, sandbox path and preferences are
// fake; the SDK initializes with the production disabled-custody options.
import 'dart:io';

import 'package:brightpath/app_bootstrap.dart';
import 'package:brightpath/core/auth/install_marker.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class _SandboxPaths extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _SandboxPaths(this.path);
  final String path;

  @override
  Future<String?> getApplicationSupportPath() async => path;
}

Map<String, String> _leftovers() => {
      'sb-ref-auth-token': '{"refresh_token":"leftover"}',
      'auth_identity_user-A': '{}',
      'sync_session_user_id': 'user-A',
      'sync_queue_quarantine': '{}',
      'native_revocation_capability.s1': 'leftover-capability',
      'bp_local_store_key_v1': 'leftover-key',
    };

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  late PathProviderPlatform previousPaths;
  late SandboxInstallMarker marker;
  var initialized = false;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('f9-bootstrap-');
    marker = SandboxInstallMarker(() async => dir);
    previousPaths = PathProviderPlatform.instance;
    PathProviderPlatform.instance = _SandboxPaths(dir.path);
    SharedPreferences.setMockInitialValues({});
  });

  tearDown(() async {
    if (initialized) {
      await Supabase.instance.dispose();
      initialized = false;
    }
    PathProviderPlatform.instance = previousPaths;
    await dir.delete(recursive: true);
  });

  test('F9 production startup purges leftover custody before SDK admission',
      () async {
    final keychain = _leftovers();
    FlutterSecureStorage.setMockInitialValues(keychain);
    await initCritical();
    initialized = true;
    expect(keychain, isEmpty);
    expect(await marker.exists(), isTrue);
    expect(Supabase.instance.client.auth.currentSession, isNull);
  });

  test('F9 production startup preserves custody on an existing installation',
      () async {
    final keychain = _leftovers();
    FlutterSecureStorage.setMockInitialValues(keychain);
    await marker.write();
    await initCritical();
    initialized = true;
    expect(keychain, _leftovers());
    expect(await marker.exists(), isTrue);
    // Disabled custody must still never restore it into the SDK.
    expect(Supabase.instance.client.auth.currentSession, isNull);
  });

  test('F9 production startup refuses Auth on purge failure and retries safely',
      () async {
    FlutterSecureStorage.setMockInitialValues(Map.unmodifiable(_leftovers()));
    await expectLater(initCritical(), throwsA(isA<UnsupportedError>()));
    expect(await marker.exists(), isFalse);
    expect(() => Supabase.instance, throwsAssertionError);

    final keychain = _leftovers();
    FlutterSecureStorage.setMockInitialValues(keychain);
    await initCritical();
    initialized = true;
    expect(keychain, isEmpty);
    expect(await marker.exists(), isTrue);
    expect(Supabase.instance.client.auth.currentSession, isNull);
  });
}
