// Unit tests for the security data models:
//   - SecurityRound.fromJson (full + minimal payloads)
//   - SecurityIncident.fromJson (full + minimal payloads)
//   - securityRoundStatusLabel / securityIncidentSeverityLabel (all values,
//     unknown values, and null)
//   - the securityRoundStatuses / securityIncidentSeverities /
//     securityCheckpoints constants the forms render from.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/security/models/security_incident.dart';
import 'package:brightpath/features/security/models/security_round.dart';

void main() {
  // ---------------------------------------------------------------------------
  // SecurityRound
  // ---------------------------------------------------------------------------
  group('SecurityRound.fromJson', () {
    test('parses a full backend row (snake_case keys)', () {
      final round = SecurityRound.fromJson(const <String, dynamic>{
        'id': 'round-1',
        'checkpoint': 'Main Gate',
        'round_time': '2026-06-10T07:30:00.000Z',
        'status': 'clear',
        'notes': 'All quiet',
        'officer_id': 'officer-9',
      });

      expect(round.id, 'round-1');
      expect(round.checkpoint, 'Main Gate');
      expect(round.roundTime, '2026-06-10T07:30:00.000Z');
      expect(round.status, 'clear');
      expect(round.notes, 'All quiet');
      expect(round.officerId, 'officer-9');
    });

    test('parses a minimal payload — missing keys become null/empty', () {
      final round = SecurityRound.fromJson(const <String, dynamic>{});

      expect(round.id, '');
      expect(round.checkpoint, '');
      expect(round.roundTime, isNull);
      expect(round.status, isNull);
      expect(round.notes, isNull);
      expect(round.officerId, isNull);
    });

    test('coerces non-string values to strings', () {
      final round = SecurityRound.fromJson(const <String, dynamic>{
        'id': 42,
        'checkpoint': 7,
      });

      expect(round.id, '42');
      expect(round.checkpoint, '7');
    });
  });

  group('formatRoundTime', () {
    test('formats an ISO timestamptz as local HH:mm (not the raw string)', () {
      final iso = DateTime(2026, 7, 10, 15, 30).toIso8601String();
      // A local-time ISO string renders its own wall-clock HH:mm.
      expect(formatRoundTime(iso), '15:30');
      // A UTC instant renders in LOCAL time — assert shape, not the exact
      // hour (the test host's timezone varies).
      final rendered = formatRoundTime('2026-07-10T07:30:00.000Z');
      expect(RegExp(r'^\d{2}:\d{2}$').hasMatch(rendered), isTrue);
      expect(rendered, isNot(contains('T')));
    });

    test('passes through unparseable values and blanks null/empty', () {
      expect(formatRoundTime('07:30'), '07:30');
      expect(formatRoundTime(null), '');
      expect(formatRoundTime('  '), '');
    });
  });

  group('securityRoundStatusLabel', () {
    test('labels every allowed status', () {
      expect(securityRoundStatusLabel('clear'), 'All clear');
      expect(securityRoundStatusLabel('issue'), 'Issue found');
    });

    test('echoes unknown statuses verbatim', () {
      expect(securityRoundStatusLabel('escalated'), 'escalated');
    });

    test('null becomes an empty string', () {
      expect(securityRoundStatusLabel(null), '');
    });
  });

  group('security round constants', () {
    test('statuses match the backend create DTO', () {
      expect(securityRoundStatuses, ['clear', 'issue']);
    });

    test('checkpoint suggestions are non-empty and include Main Gate', () {
      expect(securityCheckpoints, isNotEmpty);
      expect(securityCheckpoints, contains('Main Gate'));
    });
  });

  // ---------------------------------------------------------------------------
  // SecurityIncident
  // ---------------------------------------------------------------------------
  group('SecurityIncident.fromJson', () {
    test('parses a full backend row (snake_case keys)', () {
      final incident = SecurityIncident.fromJson(const <String, dynamic>{
        'id': 'inc-1',
        'incident_type': 'Theft',
        'severity': 'high',
        'title': 'Stolen bike',
        'description': 'Bike missing from the rack',
        'location': 'Parking Lot',
        'occurred_at': '2026-06-10T10:00:00.000Z',
        'status': 'open',
      });

      expect(incident.id, 'inc-1');
      expect(incident.incidentType, 'Theft');
      expect(incident.severity, 'high');
      expect(incident.title, 'Stolen bike');
      expect(incident.description, 'Bike missing from the rack');
      expect(incident.location, 'Parking Lot');
      expect(incident.occurredAt, '2026-06-10T10:00:00.000Z');
      expect(incident.status, 'open');
    });

    test('parses a minimal payload — missing keys become null/empty', () {
      final incident = SecurityIncident.fromJson(const <String, dynamic>{});

      expect(incident.id, '');
      expect(incident.incidentType, '');
      expect(incident.severity, '');
      expect(incident.title, '');
      expect(incident.description, isNull);
      expect(incident.location, isNull);
      expect(incident.occurredAt, isNull);
      expect(incident.status, isNull);
    });
  });

  group('securityIncidentSeverityLabel', () {
    test('labels every allowed severity', () {
      expect(securityIncidentSeverityLabel('low'), 'Low');
      expect(securityIncidentSeverityLabel('medium'), 'Medium');
      expect(securityIncidentSeverityLabel('high'), 'High');
      expect(securityIncidentSeverityLabel('critical'), 'Critical');
    });

    test('echoes unknown severities verbatim', () {
      expect(securityIncidentSeverityLabel('catastrophic'), 'catastrophic');
    });

    test('null becomes an empty string', () {
      expect(securityIncidentSeverityLabel(null), '');
    });
  });

  group('security incident constants', () {
    test('severities match the backend create DTO', () {
      expect(
        securityIncidentSeverities,
        ['low', 'medium', 'high', 'critical'],
      );
    });
  });
}
