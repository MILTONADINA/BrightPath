/// Labels a timetable view can carry. The view always says which one applies; a
/// cached copy never looks live and an unauthorised scope reveals nothing.
enum TimetableViewLabel {
  live,
  stale,
  offline,
  expired,
  revoked,
  empty,
  withdrawalScheduled,
  daylightSavingNote,
}

/// Freshness block of `GET /timetables/current` (version id, observation time,
/// custody boundary, scheduled withdrawal, resync signal).
class TimetableFreshness {
  const TimetableFreshness({
    required this.versionId,
    required this.schoolTimezone,
    required this.observedAt,
    this.custodyMinutes,
    this.withdrawalEffectiveAt,
    this.withdrawalNotice,
    this.cacheExpired = false,
    this.resyncRequired = false,
    this.pointerVersion,
    this.daylightSavingDates = const <String>[],
    this.versionNo,
    this.publishedAt,
  });

  /// Parses the API view. Missing optional blocks are tolerated; a missing
  /// version or observation time is not (the view would not be labelled).
  factory TimetableFreshness.fromView(Map<String, dynamic> view) {
    final version = view['version'] as Map<String, dynamic>;
    final freshness = view['freshness'] as Map<String, dynamic>;
    final withdrawal = freshness['withdrawal'] as Map<String, dynamic>?;
    final resync = view['resync'] as Map<String, dynamic>?;
    final labels = view['labels'] as Map<String, dynamic>?;
    return TimetableFreshness(
      versionId: version['id'] as String,
      schoolTimezone: version['school_timezone'] as String,
      observedAt: DateTime.parse(freshness['observed_at'] as String).toUtc(),
      custodyMinutes: freshness['custody_minutes'] as int?,
      withdrawalEffectiveAt: withdrawal == null
          ? null
          : DateTime.parse(withdrawal['effective_at'] as String).toUtc(),
      withdrawalNotice: withdrawal?['notice_message'] as String?,
      cacheExpired: freshness['cache_expired'] == true,
      resyncRequired: resync?['required'] == true,
      pointerVersion: resync?['pointer_version'] as int?,
      daylightSavingDates:
          ((labels?['dst_transition_dates'] as List<dynamic>?) ?? const [])
              .cast<String>(),
      versionNo: version['version_no'] as int?,
      publishedAt: freshness['published_at'] == null
          ? null
          : DateTime.parse(freshness['published_at'] as String).toUtc(),
    );
  }

  /// The non-slot blocks of a view, as stored beside a cached projection so an
  /// offline read can label itself exactly as the live view did.
  Map<String, dynamic> toViewMeta() => <String, dynamic>{
        'version': <String, dynamic>{
          'id': versionId,
          'version_no': versionNo,
          'state': 'published',
          'school_timezone': schoolTimezone,
        },
        'freshness': <String, dynamic>{
          'observed_at': observedAt.toIso8601String(),
          'published_at': publishedAt?.toIso8601String(),
          'custody_minutes': custodyMinutes,
          'cache_expired': cacheExpired,
          'withdrawal': withdrawalEffectiveAt == null
              ? null
              : <String, dynamic>{
                  'effective_at': withdrawalEffectiveAt!.toIso8601String(),
                  'notice_message': withdrawalNotice,
                },
        },
        'resync': <String, dynamic>{
          'required': false,
          'pointer_version': pointerVersion,
        },
        'labels': <String, dynamic>{
          'dst_transition_dates': daylightSavingDates,
        },
      };

  final String versionId;
  final String schoolTimezone;
  final DateTime observedAt;
  final int? custodyMinutes;
  final DateTime? withdrawalEffectiveAt;
  final String? withdrawalNotice;
  final bool cacheExpired;
  final bool resyncRequired;
  final int? pointerVersion;
  final List<String> daylightSavingDates;

  /// Human version number of the published version ("Version 7").
  final int? versionNo;

  /// When the version was published (the date shown for a replacement).
  final DateTime? publishedAt;

  Duration? get custodyBoundary =>
      custodyMinutes == null ? null : Duration(minutes: custodyMinutes!);
}

/// The ordered labels for one view. [stale] is a cached copy older than
/// [staleAfter]; [offline] is any copy served without the server.
List<TimetableViewLabel> labelTimetableView({
  required bool hasSlots,
  required bool fromCache,
  required DateTime now,
  TimetableFreshness? freshness,
  bool revoked = false,
  bool expired = false,
  Duration staleAfter = const Duration(hours: 1),
}) {
  if (revoked) return const [TimetableViewLabel.revoked];
  if (expired) return const [TimetableViewLabel.expired];
  if (freshness == null) return const [TimetableViewLabel.empty];
  final labels = <TimetableViewLabel>[
    if (fromCache) TimetableViewLabel.offline,
    if (fromCache && now.toUtc().difference(freshness.observedAt) > staleAfter)
      TimetableViewLabel.stale,
    if (!fromCache) TimetableViewLabel.live,
    if (freshness.withdrawalEffectiveAt != null &&
        freshness.withdrawalEffectiveAt!.isAfter(now.toUtc()))
      TimetableViewLabel.withdrawalScheduled,
    if (freshness.daylightSavingDates.isNotEmpty)
      TimetableViewLabel.daylightSavingNote,
    if (!hasSlots) TimetableViewLabel.empty,
  ];
  return labels;
}
