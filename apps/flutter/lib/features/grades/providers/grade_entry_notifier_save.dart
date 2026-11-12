part of 'grade_entry_provider.dart';

/// Saves dirty rows and advances their server versions before another edit can
/// reuse the still-open assessment. Kept outside the notifier's main file to
/// preserve the Flutter source-size guard.
Future<bool> saveGradeEntries(GradeEntryNotifier notifier) async {
  var initial = notifier._saveState;
  final assessmentId = initial.selectedAssessmentId;
  final classId = initial.selectedClassId;
  if (assessmentId == null || classId == null) return false;
  final entries = initial.entries
      .where(
        (entry) =>
            entry.marksObtained != null &&
            initial.dirtyStudentIds.contains(entry.studentId),
      )
      .toList();
  if (entries.isEmpty) return false;
  if (entries.any(
    (entry) => notifier._unknownCommittedStudentIds.contains(entry.studentId),
  )) {
    notifier._saveState = initial.copyWith(
      error: 'These grades reached the server, but their new versions are not '
          'available. Reload this assessment before editing again.',
    );
    return false;
  }

  final loadSeq = notifier._loadSeq;
  final rosterSnapshot = initial.entries.map(_cloneGradeEntry).toList();
  final sections = Map<String, String>.of(notifier._classSectionByStudent);
  late final SyncOwnerScope owner;
  try {
    final auth = notifier._saveAuth;
    owner = SyncOwnerScope.require(
      tenantId: auth.tenantId,
      userId: auth.user?.id,
    );
  } catch (error) {
    return _finishGradeSave(
      notifier,
      success: false,
      errorMessage: error.toString(),
      classId: classId,
      assessmentId: assessmentId,
      loadSeq: loadSeq,
    );
  }
  if (initial.gradeScale == null) {
    final scale = await loadGradeScaleOfflineFirst(
      api: notifier._api,
      cache: notifier._scaleCache,
      isOnline: notifier._saveOnline,
    );
    if (scale == null) {
      notifier._saveState = initial.copyWith(
        error: 'The grading scale is unavailable. Connect and refresh before '
            'saving.',
      );
      return false;
    }
    initial = initial.copyWith(gradeScale: scale);
  }
  if (!_gradeSaveOwnsState(
    notifier,
    classId: classId,
    assessmentId: assessmentId,
    loadSeq: loadSeq,
    owner: owner,
  )) {
    return false;
  }
  notifier._saveState = initial.copyWith(
    isSaving: true,
    error: null,
    savedOffline: false,
  );
  final refreshToken = beginScopedCacheLoad(
    'grade-entry:${owner.tenantId}:${owner.userId}:$classId:$assessmentId',
  );
  final service = GradeSaveService.withDeps(
    apiPost: generatedGradeApiPost(notifier._api),
    isOnline: () => notifier._saveOnline,
    enqueueSync: notifier._enqueue,
    tenantIdProvider: () => owner.tenantId,
    userIdProvider: () => owner.userId,
  );
  final accepted = <String>{};
  final committedOnline = <String>{};
  var savedOffline = false;
  var success = true;
  String? errorMessage;

  if (notifier._saveOnline) {
    final versioned = entries
        .where((entry) => notifier._baseVersions.containsKey(entry.studentId))
        .toList();
    if (versioned.isNotEmpty) {
      final result = await saveVersionedGradesOnline(
        api: notifier._api,
        enqueueSync: notifier._enqueue,
        payload: _gradePayload(notifier, versioned),
        tenantId: owner.tenantId,
        userId: owner.userId,
        intents: notifier.ref.read(intentSaveContextProvider),
      );
      accepted.addAll(result.acceptedStudentIds);
      committedOnline.addAll(result.committedOnlineStudentIds);
      savedOffline = result.savedOffline;
      success = result.success;
      errorMessage = result.errorMessage;
    }
    if (success) {
      final unversioned = entries
          .where(
            (entry) => !notifier._baseVersions.containsKey(entry.studentId),
          )
          .toList();
      if (unversioned.isNotEmpty) {
        final result = await service.save(_gradePayload(notifier, unversioned));
        committedOnline.addAll(result.committedOnlineStudentIds);
        if (result.success) {
          accepted.addAll(unversioned.map((entry) => entry.studentId));
          savedOffline = savedOffline || result.savedOffline;
        } else {
          success = false;
          errorMessage = result.errorMessage;
        }
      }
    }
  } else {
    final result = await service.save(_gradePayload(notifier, entries));
    committedOnline.addAll(result.committedOnlineStudentIds);
    if (result.success) {
      accepted.addAll(entries.map((entry) => entry.studentId));
      savedOffline = result.savedOffline;
    } else {
      success = false;
      errorMessage = result.errorMessage;
    }
  }

  return _refreshAndFinishGradeSave(
    notifier,
    success: success,
    accepted: accepted,
    committedOnline: committedOnline,
    savedOffline: savedOffline,
    errorMessage: errorMessage,
    owner: owner,
    classId: classId,
    assessmentId: assessmentId,
    loadSeq: loadSeq,
    rosterSnapshot: rosterSnapshot,
    sections: sections,
    refreshToken: refreshToken,
  );
}

Map<String, dynamic> _gradePayload(
  GradeEntryNotifier notifier,
  List<GradeEntryModel> entries,
) {
  final assessment = notifier._saveState.selectedAssessment;
  final payload = GradeSaveService.buildPayload(
    assessmentId: notifier._saveState.selectedAssessmentId!,
    tenantId: notifier._tenantId,
    filledEntries: entries,
    classSectionByStudent: notifier._classSectionByStudent,
    subjectId: assessment?.subjectId,
    termId: assessment?.termId,
    gradeScale: notifier._saveState.gradeScale,
  );
  for (final grade
      in (payload['grades'] as List).cast<Map<String, dynamic>>()) {
    final base = notifier._baseVersions[grade['student_id']];
    if (base != null) grade['base_updated_at'] = base.updatedAt;
  }
  return payload;
}

GradeEntryModel _cloneGradeEntry(GradeEntryModel entry) => GradeEntryModel(
      studentId: entry.studentId,
      studentName: entry.studentName,
      admissionNumber: entry.admissionNumber,
      marksObtained: entry.marksObtained,
      maxMarks: entry.maxMarks,
      letterGrade: entry.letterGrade,
      remarks: entry.remarks,
    );
