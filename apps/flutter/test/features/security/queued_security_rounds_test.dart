import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/features/security/data/security_round_day.dart';
import 'package:brightpath/features/security/models/security_round.dart';
import 'package:test/test.dart';

void main() {
  test('today filtering uses the tenant day, not the device day', () {
    final clock = TenantClock(
      'Africa/Nairobi',
      instant: () => DateTime.parse('2026-08-21T22:30:00Z'),
    );
    const rounds = [
      SecurityRound(
        id: 'tenant-today',
        checkpoint: 'Gate',
        roundTime: '2026-08-21T22:15:00Z',
      ),
      SecurityRound(
        id: 'tenant-yesterday',
        checkpoint: 'Fence',
        roundTime: '2026-08-21T20:59:00Z',
      ),
    ];

    expect(
      roundsForToday(rounds, clock).map((round) => round.id),
      ['tenant-today'],
    );
  });
}
