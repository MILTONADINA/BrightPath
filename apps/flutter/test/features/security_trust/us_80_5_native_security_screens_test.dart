// Feature 80 US-80.5 (BP-NATIVE-SECURITY-AC-001, BP-BLUEPRINT-0426-AC-001):
// native security screens. A normally invalid certificate yields the typed
// unavailable state with the exact spec copy; no screen offers an offline
// success or an unverified continuation; status is never colour-only; touch
// targets are at least 48 dp and every state is labelled for TalkBack and
// VoiceOver.
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:brightpath/core/security/transport_trust_interceptor.dart';
import 'package:brightpath/features/security_trust/secure_connection_unavailable_view.dart';
import 'package:brightpath/features/security_trust/security_trust_copy.dart';
import 'package:brightpath/features/security_trust/transport_trust_providers.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

const _exactCopy = "We can't verify a secure connection. Try another network.";

const _tls = TransportTrustResult(
  TransportOutcome.unavailable,
  TransportFailureClass.tlsUntrusted,
);

Widget _host(Widget child, {TransportTrustMonitor? monitor}) => ProviderScope(
  overrides: [
    if (monitor != null)
      transportTrustMonitorProvider.overrideWithValue(monitor),
  ],
  child: MaterialApp(
    theme: ThemeData(useMaterial3: true),
    home: Scaffold(body: child),
  ),
);

void main() {
  test('the copy constant is the exact spec sentence', () {
    expect(SecurityTrustCopy.secureConnectionUnavailable, _exactCopy);
  });

  testWidgets('an invalid certificate shows the exact TLS state', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final result = classifyTransportError(
      DioException.badCertificate(requestOptions: RequestOptions(path: '/')),
    );
    var retries = 0;
    await tester.pumpWidget(
      _host(
        SecureConnectionUnavailableView(
          result: result,
          onRetry: () => retries++,
        ),
      ),
    );
    expect(find.text(_exactCopy), findsOneWidget);
    // Not colour-only: an icon with a spoken label accompanies the text.
    expect(
      find.bySemanticsLabel(RegExp(RegExp.escape(SecurityTrustCopy.secureConnectionIconLabel))),
      findsOneWidget,
    );
    final retry = find.byKey(const Key('secure-connection-retry'));
    expect(tester.getSize(retry).height, greaterThanOrEqualTo(48));
    await tester.tap(retry);
    expect(retries, 1);
    // No unverified continuation and no offline success is offered.
    expect(find.textContaining('offline'), findsNothing);
    expect(find.textContaining('Continue'), findsNothing);
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    semantics.dispose();
  });

  testWidgets('no network uses the same plain-language state', (tester) async {
    await tester.pumpWidget(
      _host(
        const SecureConnectionUnavailableView(
          result: TransportTrustResult(
            TransportOutcome.unavailable,
            TransportFailureClass.noNetwork,
          ),
        ),
      ),
    );
    expect(find.text(_exactCopy), findsOneWidget);
  });

  testWidgets('trusted and indeterminate outcomes render nothing', (
    tester,
  ) async {
    for (final r in const [
      TransportTrustResult(TransportOutcome.trusted),
      TransportTrustResult(TransportOutcome.indeterminate),
    ]) {
      await tester.pumpWidget(
        _host(SecureConnectionUnavailableView(result: r, onRetry: () {})),
      );
      expect(find.text(_exactCopy), findsNothing);
    }
  });

  testWidgets('full-screen variant renders the TLS state', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: SecureConnectionUnavailableScreen(result: _tls)),
    );
    expect(find.text(_exactCopy), findsOneWidget);
  });

  testWidgets('banner follows the transport monitor', (tester) async {
    final monitor = TransportTrustMonitor();
    var retries = 0;
    await tester.pumpWidget(
      _host(SecureConnectionBanner(onRetry: () => retries++), monitor: monitor),
    );
    expect(find.text(_exactCopy), findsNothing);

    monitor.recordFailure(_tls);
    await tester.pump();
    expect(find.text(_exactCopy), findsOneWidget);
    final retry = find.byKey(const Key('secure-connection-banner-retry'));
    expect(tester.getSize(retry).height, greaterThanOrEqualTo(48));
    await tester.tap(retry);
    expect(retries, 1);

    monitor.recordTrusted();
    await tester.pump();
    expect(find.text(_exactCopy), findsNothing);

    monitor.recordFailure(
      const TransportTrustResult(TransportOutcome.indeterminate),
    );
    await tester.pump();
    expect(find.text(_exactCopy), findsNothing);
  });

  test('pinning stays disabled pending the accepted mobile trust ADR', () {
    expect(PinPolicy.values, [PinPolicy.disabled]);
    expect(_tls.mayMarkSynced, isFalse);
    expect(_tls.mayServeCachedAsAuthoritative, isFalse);
  });
}
