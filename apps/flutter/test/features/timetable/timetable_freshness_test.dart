// FR-013 / US-89.6: the view labels version, timezone, observation time and
// freshness; empty, stale, offline, revoked, expired and daylight-saving cases
// are labelled and a withdrawal turns a cached copy stale or unavailable (FR-016,
// US-89.7), never presenting a draft as current.
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/timetable/timetable_freshness.dart';
import 'package:brightpath/features/timetable/timetable_withdrawn_view.dart';

Map<String, dynamic> view({
  Map<String, dynamic>? withdrawal,
  bool resync = false,
  List<String> dst = const [],
}) => {
  'version': {
    'id': 'v1',
    'version_no': 1,
    'state': 'published',
    'school_timezone': 'Africa/Nairobi',
  },
  'freshness': {
    'state': withdrawal == null ? 'live' : 'withdrawal_scheduled',
    'observed_at': '2026-11-10T08:00:00.000Z',
    'custody_minutes': 1440,
    'cache_expired': false,
    'withdrawal': withdrawal,
  },
  'resync': {'required': resync, 'pointer_version': 4},
  'labels': {'dst_transition_dates': dst},
};

void main() {
  final now = DateTime.utc(2026, 11, 10, 9);

  group('timetable freshness BP-TIMETABLE-VIEW-AC-001', () {
    test('FR-013 parses the version id, school timezone, observation time and custody boundary', () {
      final f = TimetableFreshness.fromView(view());
      expect(f.versionId, 'v1');
      expect(f.schoolTimezone, 'Africa/Nairobi');
      expect(f.observedAt, DateTime.utc(2026, 11, 10, 8));
      expect(f.custodyBoundary, const Duration(hours: 24));
      expect(f.pointerVersion, 4);
      expect(f.resyncRequired, isFalse);
    });

    test('FR-013 a live view is labelled live, an empty one empty', () {
      final f = TimetableFreshness.fromView(view());
      expect(
        labelTimetableView(
          hasSlots: true,
          fromCache: false,
          now: now,
          freshness: f,
        ),
        [TimetableViewLabel.live],
      );
      expect(
        labelTimetableView(
          hasSlots: false,
          fromCache: false,
          now: now,
          freshness: f,
        ),
        [TimetableViewLabel.live, TimetableViewLabel.empty],
      );
      expect(labelTimetableView(hasSlots: false, fromCache: false, now: now), [
        TimetableViewLabel.empty,
      ]);
    });

    test('FR-013 a cached view is offline, and stale once older than the stale window', () {
      final f = TimetableFreshness.fromView(view());
      expect(
        labelTimetableView(
          hasSlots: true,
          fromCache: true,
          now: DateTime.utc(2026, 11, 10, 8, 30),
          freshness: f,
        ),
        [TimetableViewLabel.offline],
      );
      expect(
        labelTimetableView(
          hasSlots: true,
          fromCache: true,
          now: DateTime.utc(2026, 11, 10, 12),
          freshness: f,
        ),
        [TimetableViewLabel.offline, TimetableViewLabel.stale],
      );
    });

    test('FR-013 revoked and expired views show only that label and no schedule data', () {
      final f = TimetableFreshness.fromView(view());
      expect(
        labelTimetableView(
          hasSlots: true,
          fromCache: true,
          now: now,
          freshness: f,
          revoked: true,
        ),
        [TimetableViewLabel.revoked],
      );
      expect(
        labelTimetableView(
          hasSlots: true,
          fromCache: true,
          now: now,
          freshness: f,
          expired: true,
        ),
        [TimetableViewLabel.expired],
      );
    });

    test('FR-013 daylight-saving dates add a note and a scheduled withdrawal is labelled', () {
      final f = TimetableFreshness.fromView(
        view(
          dst: ['2027-03-28'],
          withdrawal: {
            'effective_at': '2026-11-20T09:00:00.000Z',
            'notice_message': 'Replaced soon',
          },
        ),
      );
      expect(f.withdrawalNotice, 'Replaced soon');
      expect(
        labelTimetableView(
          hasSlots: true,
          fromCache: false,
          now: now,
          freshness: f,
        ),
        [
          TimetableViewLabel.live,
          TimetableViewLabel.withdrawalScheduled,
          TimetableViewLabel.daylightSavingNote,
        ],
      );
    });

    test('FR-014 a resync signal is carried from the view', () {
      expect(
        TimetableFreshness.fromView(view(resync: true)).resyncRequired,
        isTrue,
      );
    });
  });

  group('timetable withdrawn view BP-TIMETABLE-WITHDRAW-AC-001', () {
    final effective = DateTime.utc(2026, 11, 20, 9);

    test('FR-016 before the effective time the copy shows with the notice', () {
      final v = cachedViewAfterWithdrawal(
        now: now,
        effectiveAt: effective,
        notice: 'Replaced soon',
      );
      expect(v.state, TimetableWithdrawnState.noticeGiven);
      expect(v.mayShowSchedule, isTrue);
      expect(v.notice, 'Replaced soon');
    });

    test('US-89.7 after the effective time the cached copy is unavailable by default', () {
      final v = cachedViewAfterWithdrawal(
        now: effective.add(const Duration(minutes: 1)),
        effectiveAt: effective,
      );
      expect(v.state, TimetableWithdrawnState.unavailable);
      expect(v.mayShowSchedule, isFalse);
    });

    test('US-89.7 where policy allows, the copy is shown explicitly stale', () {
      final v = cachedViewAfterWithdrawal(
        now: effective.add(const Duration(days: 1)),
        effectiveAt: effective,
        unavailableAfterEffective: false,
      );
      expect(v.state, TimetableWithdrawnState.stale);
      expect(v.mayShowSchedule, isTrue);
    });

    test('FR-016 a superseded version shows the replacement notice and never the old schedule', () {
      final v = cachedViewAfterWithdrawal(
        now: now,
        effectiveAt: effective,
        supersededByVersion: 'v2',
      );
      expect(v.state, TimetableWithdrawnState.replaced);
      expect(v.mayShowSchedule, isFalse);
    });

    test('FR-016 no withdrawn view ever presents a draft as current', () {
      for (final supersede in [null, 'v2']) {
        final v = cachedViewAfterWithdrawal(
          now: now,
          effectiveAt: effective,
          supersededByVersion: supersede,
        );
        expect(v.presentsDraftAsCurrent, isFalse);
      }
    });
  });
}
