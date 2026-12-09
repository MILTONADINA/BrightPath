import 'package:material_ui/material_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:cupertino_ui/cupertino_ui.dart'
    show GlobalCupertinoLocalizations;

import 'i18n/locale_activation_gate.dart';
import 'l10n/app_localizations_generated/l10n/app_localizations.dart';

/// The business application cannot open until critical initialization succeeds.
/// Retry re-enters the same gate; it never calls [onReady] directly.
Future<void> startWithCriticalRecovery({
  required Future<void> Function() initialize,
  required Future<void> Function() onReady,
}) async {
  try {
    await initialize();
  } catch (_) {
    runApp(
      StartupRecovery(
        onRetry: () async {
          await initialize();
          await onReady();
        },
      ),
    );
    return;
  }
  await onReady();
}

/// Critical-startup failure surface. Never receives or renders an exception,
/// account identity or credential. The business application remains unopened.
class StartupRecovery extends StatefulWidget {
  const StartupRecovery({required this.onRetry, super.key});

  final Future<void> Function() onRetry;

  @override
  State<StartupRecovery> createState() => _StartupRecoveryState();
}

class _StartupRecoveryState extends State<StartupRecovery> {
  bool _retrying = false;

  Future<void> _retry() async {
    if (_retrying) return;
    setState(() => _retrying = true);
    try {
      await widget.onRetry();
    } catch (_) {
      // Keep recovery available without displaying or logging secret-bearing
      // platform errors. The next explicit attempt can retry after unlock.
    } finally {
      if (mounted) setState(() => _retrying = false);
    }
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
        debugShowCheckedModeBanner: false,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        supportedLocales: kNativeLocaleGate
            .admittedLocales(AppLocalizations.supportedLocales),
        localeResolutionCallback: (device, supported) =>
            kNativeLocaleGate.resolve(device, supported),
        home: Builder(
          builder: (context) {
            final strings = AppLocalizations.of(context)!;
            return Scaffold(
              body: SafeArea(
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.lock_outline, size: 48),
                        const SizedBox(height: 16),
                        Text(strings.error),
                        const SizedBox(height: 16),
                        if (_retrying)
                          const CircularProgressIndicator()
                        else
                          FilledButton(
                            onPressed: _retry,
                            child: Text(strings.retry),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      );
}
