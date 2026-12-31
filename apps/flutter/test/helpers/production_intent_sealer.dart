// The at-rest intent sealer production resolves, over a mocked platform
// keystore. Only the platform channel is faked: the provider default, the
// custodian, the adapter and the cipher are the shipped code.

import 'package:brightpath/core/database/local_store_key.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_sealer.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

/// An installed device: the keystore holds the local-store key that the
/// database open created (ADR-011).
Future<IntentPayloadSealer> productionIntentSealer() async {
  TestWidgetsFlutterBinding.ensureInitialized();
  FlutterSecureStorage.setMockInitialValues({});
  await SecureLocalStoreKeyCustodian().createVerified();
  return resolveProductionSealer();
}

/// A new process: resolves the provider default again, keystore untouched.
IntentPayloadSealer resolveProductionSealer() {
  final container = ProviderContainer();
  addTearDown(container.dispose);
  return container.read(intentPayloadSealerProvider);
}
