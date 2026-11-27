// INV-VERIFY-024-CLASS: Enumerates every hand-written lib literal and every shipped ARB catalogue and asserts none claims an unproven offline transport.
// Feature 57 (API sync / offline) native row proof: FR-026.
//
// The refusal runs over the real shipped product text: every ARB catalogue
// under lib/l10n and every string literal in lib. The native operation
// catalogue and the background contract are the real lib code.

import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/offline/background_task_outcome.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/unsupported_transport_claims.dart';
import 'package:flutter_test/flutter_test.dart';

const _req = 'BP-OFFLINE-UNSUPPORTED-TRANSPORT-001';
const _guard = 'lib/core/offline/unsupported_transport_claims.dart';

Map<String, Map<String, String>> _arbCatalogues() => {
      for (final file in Directory('lib/l10n').listSync().whereType<File>())
        if (file.path.endsWith('.arb'))
          file.uri.pathSegments.last: {
            for (final entry
                in (jsonDecode(file.readAsStringSync()) as Map).entries)
              if (!(entry.key as String).startsWith('@') &&
                  entry.value is String)
                entry.key as String: entry.value as String,
          },
    };

final _literals = [
  RegExp(r"'((?:[^'\\]|\\.)*)'"),
  RegExp(r'"((?:[^"\\]|\\.)*)"'),
];

/// Single-line string literals of hand-written lib code, keyed by location.
/// Comments and generated files are skipped; the refusal list itself is the
/// only exempt file because it must name the claims it refuses.
Map<String, String> _libLiterals() {
  final literals = <String, String>{};
  final productionSources =
      Directory('lib').listSync(recursive: true).whereType<File>().where(
            (f) =>
                f.path.endsWith('.dart') &&
                !f.path.endsWith('.g.dart') &&
                f.path != _guard,
          );
  for (final file in productionSources) {
    final lines = file.readAsLinesSync();
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line.trimLeft().startsWith('//')) continue;
      final comment = line.indexOf(' // ');
      if (comment >= 0) line = line.substring(0, comment);
      var k = 0;
      for (final pattern in _literals) {
        for (final match in pattern.allMatches(line)) {
          literals['${file.path}:${i + 1}#${k++}'] = match.group(1)!;
        }
      }
    }
  }
  return literals;
}

void main() {
  test(
    '$_req FR-026: peer sync, predictive private caching, guaranteed '
    'background delivery and lost-byte recovery are not exposed, and any such '
    'claim in shipped product text is refused',
    () async {
      // The refusal recognises each unproven transport, English and French,
      // and never refuses the honest limits the app states.
      final claims = {
        'Sync directly with nearby devices via peer-to-peer sync.':
            UnprovenTransport.peerToPeerSync,
        'Synchronisation pair à pair entre appareils.':
            UnprovenTransport.peerToPeerSync,
        'We use predictive private caching to prefetch your data.':
            UnprovenTransport.predictivePrivateCaching,
        'Background delivery is guaranteed even when the app is closed.':
            UnprovenTransport.guaranteedBackgroundDelivery,
        'Your changes will always sync in the background.':
            UnprovenTransport.guaranteedBackgroundDelivery,
        'Envoi garanti de vos données.':
            UnprovenTransport.guaranteedBackgroundDelivery,
        'We can recover lost device data after a wipe.':
            UnprovenTransport.lostByteRecovery,
        'Nous pouvons récupérer les données perdues.':
            UnprovenTransport.lostByteRecovery,
      };
      claims.forEach((text, transport) {
        expect(unprovenTransportClaimsIn(text), contains(transport));
        expect(
          () => refuseUnprovenTransportClaims({'k': text}),
          throwsA(isA<UnprovenTransportClaimRefused>()),
          reason: text,
        );
      });
      expect(
        claims.values.toSet(),
        UnprovenTransport.values.toSet(),
      );
      expect(unprovenTransportClaimsIn(kUnsyncedDataRpoStatement), isEmpty);
      expect(
        unprovenTransportClaimsIn(
          'Changes sync when the app is open and connected.',
        ),
        isEmpty,
      );

      // Every shipped ARB catalogue passes the refusal, and no translation has
      // a key without the English source the refusal also checks.
      final arbs = _arbCatalogues();
      expect(arbs.keys, containsAll(['app_en.arb', 'app_fr.arb']));
      final english = arbs['app_en.arb']!;
      expect(english.length, greaterThan(100));
      arbs.forEach((name, messages) {
        refuseUnprovenTransportClaims(messages);
        expect(english.keys, containsAll(messages.keys), reason: name);
      });

      // Every hand-written string literal in lib passes the refusal.
      final literals = _libLiterals();
      expect(literals.length, greaterThan(1000));
      refuseUnprovenTransportClaims(literals);

      // Nothing exposes such a transport: the native catalogue is closed and
      // the release gate refuses an uncatalogued peer operation.
      expect(
        nativeCatalogueOperationIds().where(
          (id) => unprovenTransportClaimsIn(id.replaceAll('_', ' ')).isNotEmpty,
        ),
        isEmpty,
      );
      expect(
        catalogueOperationIdFor(
          table: 'peer_sync',
          type: SyncOperationType.create,
        ),
        isNull,
      );
      expect(
        () => OfflineQueueGate(NativeOfflineBoundary.firstSchoolPortalV1)
            .requireAdmitted('peer.sync.push'),
        throwsA(
          isA<OfflineQueueRefused>().having(
            (error) => error.reason,
            'reason',
            OfflineQueueRefusalReason.notInCatalogue,
          ),
        ),
      );

      // Background work is best-effort: a failed run reports false and is
      // never a delivery promise.
      expect(
        await reportBackgroundTaskOutcome(
          () async => throw StateError('no network'),
        ),
        isFalse,
      );
    },
  );
}
