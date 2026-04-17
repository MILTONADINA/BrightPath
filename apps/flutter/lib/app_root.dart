import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'l10n/app_localizations.dart';
import 'core/debug/sync_debug_overlay.dart';
import 'core/offline/sync_status_banner.dart';
import 'core/performance/performance_monitor.dart';
import 'core/router/app_router.dart';
import 'core/theme/brightpath_theme.dart';
import 'core/update/update_dialog.dart';

/// Root widget. Kept in its own file to keep main.dart focused on bootstrap.
class BrightPathApp extends ConsumerWidget {
  const BrightPathApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);

    // Wrap the app with the performance HUD in debug/profile mode.
    // In release mode PerformanceHud is a transparent passthrough.
    return MaterialApp.router(
      title: 'BrightPath',
      theme: BrightPathTheme.light,
      darkTheme: BrightPathTheme.dark,
      themeMode: ThemeMode.system,
      routerConfig: router,
      debugShowCheckedModeBanner: false,
      // ── Localization ─────────────────────────────────────────────────────
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      supportedLocales: AppLocalizations.supportedLocales,
      // Use system locale; falls back to English if unsupported.
      // Layer order (innermost → outermost):
      //   UpdateGate → blocks navigation until update check passes.
      //   SyncStatusBanner → shown when operations permanently fail
      //   PerformanceHud → debug-only overlay; transparent passthrough in release.
      //   SyncDebugOverlay → debug-only
      builder: (context, child) {
        final gated = UpdateGate(child: child ?? const SizedBox.shrink());
        final withBanner = SyncStatusBanner(child: gated);
        final withPerf = PerformanceHud(child: withBanner);
        return kDebugMode ? SyncDebugOverlay(child: withPerf) : withPerf;
      },
    );
  }
}
