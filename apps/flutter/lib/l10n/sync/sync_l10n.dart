import 'package:material_ui/material_ui.dart';

import '../app_localizations_generated/l10n/app_localizations_sync.dart';

export '../app_localizations_generated/l10n/app_localizations_sync.dart'
    show SyncLocalizations;

/// The sync area's words. As with [BrightPathLocalizations], the English
/// fallback keeps isolated widget tests and embedders without the delegate
/// usable; the app registers [SyncLocalizations.delegate].
extension BrightPathSyncLocalizations on BuildContext {
  SyncLocalizations get syncL10n =>
      SyncLocalizations.of(this) ?? lookupSyncLocalizations(const Locale('en'));
}
