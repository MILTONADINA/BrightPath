import 'package:material_ui/material_ui.dart';

import 'app_localizations_generated/l10n/app_localizations.dart';

/// Short, null-safe access to the generated ARB localizations.
///
/// The English fallback keeps isolated widget tests and embedders that omit
/// localization delegates usable; the production app always resolves the
/// active locale through [AppLocalizations.delegate].
extension BrightPathLocalizations on BuildContext {
  AppLocalizations get l10n =>
      AppLocalizations.of(this) ?? lookupAppLocalizations(const Locale('en'));

  String localizedGreeting(DateTime now) {
    if (now.hour < 12) return l10n.goodMorning;
    if (now.hour < 17) return l10n.goodAfternoon;
    return l10n.goodEvening;
  }
}
