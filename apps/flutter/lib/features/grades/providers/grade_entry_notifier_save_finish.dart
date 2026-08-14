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
    );
  } finally {
    refreshToken.invalidate();
  }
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
  final remainingDirty = {...notifier._saveState.dirtyStudentIds}
    ..removeAll(accepted);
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
