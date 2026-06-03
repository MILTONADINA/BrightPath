import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for SyncApi
void main() {
  final instance = BrightpathApi().getSyncApi();

  group(SyncApi, () {
    // Get offline data pack for PWA
    //
    //Future syncControllerGetOfflinePack() async
    test('test syncControllerGetOfflinePack', () async {
      // TODO
    });

    // Sync table data for offline PWA
    //
    //Future syncControllerSyncTable(String table) async
    test('test syncControllerSyncTable', () async {
      // TODO
    });

  });
}
