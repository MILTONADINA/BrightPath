import 'package:material_ui/material_ui.dart';

import '../../../l10n/app_localizations_generated/l10n/app_localizations_notifications.dart';

/// The inbox's own localisation set (`lib/l10n/notifications`), with the same
/// English fallback as the main set for a tree that omits the delegate.
extension NotificationInboxL10n on BuildContext {
  NotificationsLocalizations get inboxL10n =>
      NotificationsLocalizations.of(this) ??
      lookupNotificationsLocalizations(const Locale('en'));
}
