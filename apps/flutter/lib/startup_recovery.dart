import 'package:material_ui/material_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:cupertino_ui/cupertino_ui.dart'
    show GlobalCupertinoLocalizations;

import 'i18n/locale_activation_gate.dart';
import 'core/database/local_store_key.dart' show LocalStoreRecoveryInterrupted;
import 'l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'l10n/app_localizations_generated/l10n/app_localizations_notifications.dart';
import 'l10n/sync/sync_l10n.dart';

/// The business application cannot open until critical initialization succeeds.
/// Retry re-enters the same gate; it never calls [onReady] directly.
Future<void> startWithCriticalRecovery({
  required Future<void> Function() initialize,
  required Future<void> Function() onReady,
}) async {
  try {
    await initialize();
    await onReady();
  } catch (error) {
    runApp(
      StartupRecovery(
        message: error is LocalStoreRecoveryInterrupted
            ? 'Local changes are indeterminate. Local data could not be opened. '
                'Recovery is incomplete and unreadable data may have been '
                'removed. Changes not confirmed by the server may not have '
                'been recorded. Unlock this device and retry. Check server '
                'records before repeating any possibly sent change.'
            : null,
        onRetry: () async {
          await initialize();
          await onReady();
        },
      ),
    );
    return;
  }
}

/// Critical-startup failure surface. Never receives or renders an exception,
/// account identity or credential. The business application remains unopened.
class StartupRecovery extends StatefulWidget {
  const StartupRecovery({
    required this.onRetry,
    this.message,
    this.actionLabel,
    super.key,
  });

  final Future<void> Function() onRetry;
  final String? message;
  final String? actionLabel;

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
          SyncLocalizations.delegate,
          NotificationsLocalizations.delegate,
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
                  child: SingleChildScrollView(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.lock_outline, size: 48),
                          const SizedBox(height: 16),
                          Text(widget.message ?? strings.error),
                          const SizedBox(height: 16),
                          if (_retrying)
                            const CircularProgressIndicator()
                          else
                            FilledButton(
                              onPressed: _retry,
                              child: Text(widget.actionLabel ?? strings.retry),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      );
}
