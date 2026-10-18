import '../../../core/time/tenant_clock.dart';
import '../models/security_round.dart';

/// Selects rounds that belong to the tenant's current calendar day.
///
/// `round_time` is an instant. Comparing it in the phone timezone assigned
/// cross-midnight patrols to the wrong school day when the device travelled or
/// was configured outside the tenant country.
List<SecurityRound> roundsForToday(
  List<SecurityRound> rounds,
  TenantClock clock,
) {
  final now = clock.now;
  return rounds.where((round) {
    final parsed = DateTime.tryParse(round.roundTime ?? '');
    final instant = parsed == null ? null : clock.localize(parsed);
    return instant != null &&
        instant.year == now.year &&
        instant.month == now.month &&
        instant.day == now.day;
  }).toList();
}
