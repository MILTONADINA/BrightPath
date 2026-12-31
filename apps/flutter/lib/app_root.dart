import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:cupertino_ui/cupertino_ui.dart'
    show GlobalCupertinoLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'l10n/app_localizations_generated/l10n/app_localizations_notifications.dart';
import 'l10n/sync/sync_l10n.dart';
import 'i18n/locale_activation_gate.dart';
import 'core/auth/auth_service.dart';
import 'core/debug/sync_debug_overlay.dart';
import 'core/notifications/push_notification_service.dart';
import 'core/notifications/push_event_feed_wake.dart';
import 'core/offline/intent/intent_providers.dart'
    show intentDispatcherProvider;
import 'core/offline/intent/intent_session_dispatcher.dart'
    show wakeTypedIntentDrain;
import 'core/offline/sync_status_banner.dart';
import 'core/performance/performance_monitor.dart';
import 'core/router/app_router.dart';
import 'core/realtime/event_feed_lifecycle.dart';
import 'core/realtime/event_feed_provider.dart';
import 'core/theme/brightpath_theme.dart';
import 'core/update/update_dialog.dart';
import 'features/offline_preload/providers/offline_preload_providers.dart'
    show partitionFenceSyncProvider;

/// Root widget. Kept in its own file to keep main.dart focused on bootstrap.
class BrightPathApp extends ConsumerWidget {
  const BrightPathApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    // Feature 57 FR-003/FR-017: apply the offline partition fence on every
    // session change, even while the preload screen is closed.
    ref.watch(partitionFenceSyncProvider);

    // F-022: wire push-notification taps to the in-app router, gated on auth so
    // a tap while signed out does not deep-link into an authed screen. Cheap +
    // idempotent to re-set on rebuild (the router instance is stable).
    PushNotificationService.configureNavigation(
      (route) => router.go(route),
      isAuthenticated: () =>
          ref.read(authProvider).status == AuthStatus.authenticated,
    );
    configurePushEventFeedWake(() {
      ref.read(durableEventFeedProvider)?.wake();
      // ADR-012 F7: push receipt and deep-link taps drain typed intents under
      // the foreground fences (same generation and partition as the drain).
      wakeTypedIntentDrain(() => ref.read(intentDispatcherProvider)).ignore();
    });

    // Wrap the app with the performance HUD in debug builds only.
    // In profile and release builds PerformanceHud is a transparent passthrough.
    return MaterialApp.router(
      title: 'BrightPath',
      theme: BrightPathTheme.light,
      darkTheme: BrightPathTheme.dark,
      highContrastTheme: BrightPathTheme.highContrast,
      highContrastDarkTheme: BrightPathTheme.highContrast,
      themeMode: ThemeMode.system,
      // routerProvider supplies standalone Material pages for go_router 17,
      // whose automatic app-type detection still uses Flutter's legacy type.
      routerConfig: router,
      debugShowCheckedModeBanner: false,
      // ── Localization ─────────────────────────────────────────────────────
      localizationsDelegates: const [
        AppLocalizations.delegate,
        SyncLocalizations.delegate,
        NotificationsLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      // FR-013: only profile-admitted locales are advertised; a denied device
      // locale resolves to English (the rendering fallback).
      supportedLocales:
          kNativeLocaleGate.admittedLocales(AppLocalizations.supportedLocales),
      localeResolutionCallback: (device, supported) =>
          kNativeLocaleGate.resolve(device, supported),
      // Use system locale; falls back to English if unsupported.
      // Layer order (innermost → outermost):
      //   UpdateGate → blocks navigation until update check passes.
      //   SyncStatusBanner → shown when operations permanently fail
      //   PerformanceHud → debug-only overlay; passthrough in profile/release.
      //   SyncDebugOverlay → debug-only
      builder: (context, child) {
        final gated = UpdateGate(child: child ?? const SizedBox.shrink());
        final withBanner = SyncStatusBanner(child: gated);
        final withPerf = PerformanceHud(child: withBanner);
        final content =
            kDebugMode ? SyncDebugOverlay(child: withPerf) : withPerf;
        // ── Right-to-left support ──────────────────────────────────────────
        // Arabic (and any future RTL locale) renders right-to-left; every
        // other supported locale renders left-to-right. We resolve direction
        // from the active locale rather than relying solely on the framework
        // default so that the entire overlay stack (banners, dialogs, debug
        // HUD) inherits a single, consistent text direction.
        final direction = textDirectionForLocale(
          Localizations.maybeLocaleOf(context),
        );
        return EventFeedLifecycle(
          child: Directionality(
            textDirection: direction,
            child: content,
          ),
        );
      },
    );
  }
}

/// Set of language codes that must render right-to-left.
///
/// Kept as a top-level constant so it can be unit-tested independently of the
/// widget tree. Add future RTL locales (e.g. Persian `fa`, Urdu `ur`) here.
const Set<String> kRtlLanguageCodes = <String>{'ar'};

/// Resolves the [TextDirection] for the active [locale].
///
/// Returns [TextDirection.rtl] for right-to-left languages (Arabic) and
/// [TextDirection.ltr] for everything else, including a null locale (which can
/// occur before localizations have resolved on first frame).
TextDirection textDirectionForLocale(Locale? locale) {
  if (locale != null && kRtlLanguageCodes.contains(locale.languageCode)) {
    return TextDirection.rtl;
  }
  return TextDirection.ltr;
}
