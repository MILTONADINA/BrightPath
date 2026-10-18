part of 'grade_entry_provider.dart';

Future<bool> _refreshAndFinishGradeSave(
  GradeEntryNotifier notifier, {
  required bool success,
  required Set<String> accepted,
  required Set<String> committedOnline,
  required bool savedOffline,
  required String? errorMessage,
  required SyncOwnerScope owner,
  required String classId,
  required String assessmentId,
  required int loadSeq,
  required List<GradeEntryModel> rosterSnapshot,
  required Map<String, String> sections,
  required CacheLoadToken refreshToken,
}) async {
  try {
    if (committedOnline.isNotEmpty &&
        _gradeSaveOwnsState(
          notifier,
          classId: classId,
          assessmentId: assessmentId,
          loadSeq: loadSeq,
          owner: owner,
        )) {
      final refresh = await refreshCommittedGradeBases(
        api: notifier._api,
        cache: notifier._snapshotCache,
        classId: classId,
        assessmentId: assessmentId,
        committedStudentIds: committedOnline,
        rosterEntries: rosterSnapshot,
        sectionByStudent: sections,
        loadToken: refreshToken,
      );
      if (refresh.superseded ||
          !_gradeSaveOwnsState(
            notifier,
            classId: classId,
            assessmentId: assessmentId,
            loadSeq: loadSeq,
            owner: owner,
          )) {
        return success;
      }
      if (!refresh.success) {
        notifier._unknownCommittedStudentIds.addAll(committedOnline);
        return _finishGradeSave(
          notifier,
          success: false,
          accepted: accepted,
          savedOffline: savedOffline,
          errorMessage: refresh.errorMessage,
          classId: classId,
          assessmentId: assessmentId,
          loadSeq: loadSeq,
          owner: owner,
          sentSnapshot: rosterSnapshot,
        );
      }
      notifier._baseVersions = Map.unmodifiable(refresh.baseVersions!);
      notifier._unknownCommittedStudentIds.removeAll(committedOnline);
    }
    return _finishGradeSave(
      notifier,
      success: success,
      accepted: accepted,
      savedOffline: savedOffline,
      errorMessage: errorMessage,
      classId: classId,
      assessmentId: assessmentId,
      loadSeq: loadSeq,
      owner: owner,
      sentSnapshot: rosterSnapshot,
    );
  } finally {
    refreshToken.invalidate();
  }
}

/// The editable fields this row actually sent — marks and remarks are the only
/// two a teacher can change from StudentGradeRow, and the letter grade is
/// derived from the marks. Compared as a single value so a row is "unchanged"
/// only when BOTH still match what went out.
String _sentGradeRowValue(GradeEntryModel entry) =>
    '${entry.marksObtained}|${entry.remarks}';

/// The accepted rows whose live value still equals the value that was sent.
///
/// The grade inputs stay editable for the whole round trip, so a teacher can
/// change a mark AFTER its old value has already been transmitted. Clearing
/// every accepted row's dirty flag then told the teacher the newer edit was
/// saved and excluded it from the next Save — the edit was silently lost on
/// reload. A row that changed mid-flight stays dirty so the next Save carries
/// it. [sentSnapshot] is the deep clone captured before the request went out.
Set<String> _acceptedRowsStillMatchingSentValue(
  GradeEntryNotifier notifier, {
  required Set<String> accepted,
  required List<GradeEntryModel> sentSnapshot,
}) {
  if (accepted.isEmpty) return const {};
  final sent = {
    for (final entry in sentSnapshot)
      entry.studentId: _sentGradeRowValue(entry),
  };
  final live = {
    for (final entry in notifier._saveState.entries)
      entry.studentId: _sentGradeRowValue(entry),
  };
  return {
    for (final studentId in accepted)
      // Fail closed on an unknown row: never clear a dirty flag we cannot
      // prove is still the value the server received.
      if (sent.containsKey(studentId) &&
          live.containsKey(studentId) &&
          live[studentId] == sent[studentId])
        studentId,
  };
}

bool _finishGradeSave(
  GradeEntryNotifier notifier, {
  required bool success,
  Set<String> accepted = const {},
  bool savedOffline = false,
  String? errorMessage,
  required String classId,
  required String assessmentId,
  required int loadSeq,
  SyncOwnerScope? owner,
  List<GradeEntryModel> sentSnapshot = const [],
}) {
  if (!_gradeSaveOwnsState(
    notifier,
    classId: classId,
    assessmentId: assessmentId,
    loadSeq: loadSeq,
    owner: owner,
  )) {
    return success;
  }
  final remainingDirty = {...notifier._saveState.dirtyStudentIds}..removeAll(
      _acceptedRowsStillMatchingSentValue(
        notifier,
        accepted: accepted,
        sentSnapshot: sentSnapshot,
      ),
    );
  notifier._saveState = notifier._saveState.copyWith(
    isSaving: false,
    savedOffline: success ? savedOffline : null,
    error: success ? null : errorMessage ?? 'Failed to save grades',
    dirtyStudentIds: remainingDirty,
  );
  return success;
}

bool _gradeSaveOwnsState(
  GradeEntryNotifier notifier, {
  required String classId,
  required String assessmentId,
  required int loadSeq,
  SyncOwnerScope? owner,
}) {
  if (!notifier._saveMounted ||
      notifier._loadSeq != loadSeq ||
      notifier._saveState.selectedClassId != classId ||
      notifier._saveState.selectedAssessmentId != assessmentId) {
    return false;
  }
  if (owner == null) return true;
  final auth = notifier._saveAuth;
  return auth.tenantId == owner.tenantId && auth.user?.id == owner.userId;
}
