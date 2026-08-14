import 'package:flutter/widgets.dart';

import '../../../l10n/l10n_context.dart';

String localizedClinicVisitStatusLabel(BuildContext context, String status) {
  return switch (status) {
    'observation' => context.l10n.underObservation,
    'discharged' => context.l10n.discharged,
    'admitted' => context.l10n.admitted,
    'referred' => context.l10n.referred,
    _ => status,
  };
}

String localizedClinicVisitSyncLabel(BuildContext context, String status) {
  return switch (status) {
    'failed' => context.l10n.syncFailed,
    'conflicted' => context.l10n.needsReview,
    _ => context.l10n.pendingSync,
  };
}
