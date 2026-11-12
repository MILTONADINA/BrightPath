// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'BrightPath';

  @override
  String get clinic => 'Clinic';

  @override
  String get schoolClinic => 'School clinic';

  @override
  String get worksOfflineSync => 'Works offline — syncs when connected';

  @override
  String get todaysVisits => 'Today\'s Visits';

  @override
  String get viewAll => 'View all';

  @override
  String get noVisitsToday => 'No visits logged yet today.';

  @override
  String visitsToday(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count visits today',
      one: '1 visit today',
    );
    return '$_temp0';
  }

  @override
  String get goodMorning => 'Good morning';

  @override
  String get goodAfternoon => 'Good afternoon';

  @override
  String get goodEvening => 'Good evening';

  @override
  String get attendance => 'Attendance';

  @override
  String get grades => 'Grades';

  @override
  String get failedLoadGrades => 'Failed to load grades';

  @override
  String get noGradesAvailable => 'No grades available yet';

  @override
  String get subjectFallback => 'Subject';

  @override
  String get messages => 'Messages';

  @override
  String get timetable => 'Timetable';

  @override
  String get settings => 'Settings';

  @override
  String get offline => 'Offline';

  @override
  String get syncPending => 'Syncing...';

  @override
  String get savedOffline => 'Saved offline';

  @override
  String changesNeedReview(int count) {
    return '$count changes need review — a newer server version exists';
  }

  @override
  String get offlineChangesSync => 'Offline — changes will sync when connected';

  @override
  String changesSyncing(int count) {
    return '$count changes syncing...';
  }

  @override
  String syncFailures(int count) {
    return '$count sync failures';
  }

  @override
  String get allSynced => 'All synced';

  @override
  String get retry => 'Retry';

  @override
  String get cancel => 'Cancel';

  @override
  String get save => 'Save';

  @override
  String get search => 'Search';

  @override
  String get noData => 'No data available';

  @override
  String get dashboard => 'Dashboard';

  @override
  String get students => 'Students';

  @override
  String get teachers => 'Teachers';

  @override
  String get parents => 'Parents';

  @override
  String get classes => 'Classes';

  @override
  String get subjects => 'Subjects';

  @override
  String get fees => 'Fees';

  @override
  String studentFees(String name) {
    return '$name — Fees';
  }

  @override
  String get failedLoadFees => 'Failed to load fees';

  @override
  String get noOutstandingFees => 'No outstanding fees';

  @override
  String get totalOutstanding => 'Total Outstanding';

  @override
  String get balanceDue => 'Balance Due';

  @override
  String get invoicePending => 'PENDING';

  @override
  String get invoicePartial => 'PARTIAL';

  @override
  String get invoiceOverdue => 'OVERDUE';

  @override
  String get invoicePaid => 'PAID';

  @override
  String get reports => 'Reports';

  @override
  String get notifications => 'Notifications';

  @override
  String get profile => 'Profile';

  @override
  String get logout => 'Log out';

  @override
  String get login => 'Log in';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get forgotPassword => 'Forgot password?';

  @override
  String get welcome => 'Welcome';

  @override
  String get loading => 'Loading...';

  @override
  String get error => 'Error';

  @override
  String get tryAgain => 'Try again';

  @override
  String get delete => 'Delete';

  @override
  String get edit => 'Edit';

  @override
  String get add => 'Add';

  @override
  String get confirm => 'Confirm';

  @override
  String get close => 'Close';

  @override
  String get yes => 'Yes';

  @override
  String get no => 'No';

  @override
  String get savedOfflineWillSync => 'Saved offline — will sync when connected';

  @override
  String get saving => 'Saving...';

  @override
  String get failedLoadClasses => 'Failed to load classes';

  @override
  String get failedLoadStudents => 'Failed to load students';

  @override
  String get checkConnectionTryAgain => 'Check your connection and try again.';

  @override
  String todayDate(String date) {
    return 'Today — $date';
  }

  @override
  String capacityCount(int count) {
    return 'capacity $count';
  }

  @override
  String get done => 'Done';

  @override
  String get allPresent => 'All Present';

  @override
  String get present => 'Present';

  @override
  String get absent => 'Absent';

  @override
  String get late => 'Late';

  @override
  String get excused => 'Excused';

  @override
  String attendanceCountSummary(int presentCount, int absentCount) {
    return '$presentCount Present · $absentCount Absent';
  }

  @override
  String get saveAttendance => 'Save Attendance';

  @override
  String get searchStudents => 'Search students...';

  @override
  String attendanceSavedSummary(int presentCount, int absentCount) {
    return 'Attendance saved — $presentCount present, $absentCount absent';
  }

  @override
  String get undo => 'Undo';

  @override
  String get failedSaveAttendance =>
      'Could not save attendance. Check your connection and try again.';

  @override
  String get enterGrades => 'Enter Grades';

  @override
  String enterGradesForClass(String className) {
    return 'Enter Grades — $className';
  }

  @override
  String get gradesSavedOffline =>
      'Grades saved offline — will sync when connected';

  @override
  String gradesSavedCount(int count) {
    return 'Grades saved for $count students';
  }

  @override
  String get failedSaveGrades => 'Failed to save grades';

  @override
  String get selectClassAssessment => 'Select a class and assessment to begin';

  @override
  String get selectAssessment => 'Select an assessment';

  @override
  String get selectAssessmentLabel => 'Select Assessment';

  @override
  String get noStudentsEnrolled => 'No students enrolled';

  @override
  String get selectClass => 'Select Class';

  @override
  String get noAssessmentsForClass => 'No assessments found for this class';

  @override
  String assessmentOption(String name, String subject, int maxMarks) {
    return '$name (${subject}max: $maxMarks)';
  }

  @override
  String studentsGraded(int filledCount, int totalCount) {
    return '$filledCount of $totalCount students graded';
  }

  @override
  String get saveGrades => 'Save Grades';

  @override
  String get addRemarks => 'Add remarks';

  @override
  String get optionalRemarks => 'Optional remarks...';

  @override
  String get mondayShort => 'Mon';

  @override
  String get tuesdayShort => 'Tue';

  @override
  String get wednesdayShort => 'Wed';

  @override
  String get thursdayShort => 'Thu';

  @override
  String get fridayShort => 'Fri';

  @override
  String get saturdayShort => 'Sat';

  @override
  String get sundayShort => 'Sun';

  @override
  String get failedLoadTimetable => 'Failed to load timetable';

  @override
  String get noClassesScheduled => 'No classes scheduled';

  @override
  String get classFallback => 'Class';

  @override
  String get logClinicVisit => 'Log Clinic Visit';

  @override
  String get studentRequired => 'Student *';

  @override
  String get searchStudentHint => 'Search by name or admission number';

  @override
  String get selectStudentFromList =>
      'Search and select a student from the list';

  @override
  String get complaintRequiredLabel => 'Complaint *';

  @override
  String get complaintRequired => 'Complaint is required';

  @override
  String get diagnosis => 'Diagnosis';

  @override
  String get treatment => 'Treatment';

  @override
  String get temperatureCelsius => 'Temperature (°C)';

  @override
  String get enterNumberCelsius => 'Enter a number (°C)';

  @override
  String get temperatureRange => 'Temperature must be between 25 and 45 °C';

  @override
  String get status => 'Status';

  @override
  String get returnToClass => 'Return to class';

  @override
  String get saveVisit => 'Save Visit';

  @override
  String get underObservation => 'Under observation';

  @override
  String get discharged => 'Discharged';

  @override
  String get admitted => 'Admitted';

  @override
  String get referred => 'Referred';

  @override
  String get clinicVisitSaved => 'Clinic visit saved';

  @override
  String get clinicVisits => 'Clinic Visits';

  @override
  String get logVisit => 'Log Visit';

  @override
  String get clinicVisit => 'Clinic visit';

  @override
  String get noClinicVisits => 'No clinic visits yet';

  @override
  String get logVisitHint => 'Tap \"Log Visit\" to record a student visit.';

  @override
  String get syncFailed => 'Sync failed';

  @override
  String get needsReview => 'Needs review';

  @override
  String get pendingSync => 'Pending sync';

  @override
  String get couldNotSaveClinicVisit =>
      'Could not save the clinic visit. Check the details and try again.';

  @override
  String get closeAttachment => 'Close';

  @override
  String get attachImage => 'Attach image';

  @override
  String get typeMessage => 'Type a message...';

  @override
  String get sendPhoto => 'Send a photo';

  @override
  String get choosePhoto =>
      'Tap the box to choose from your camera or photo library.';

  @override
  String get noConversations => 'No conversations yet';

  @override
  String get startConversationHint =>
      'Start a new conversation using the compose button';

  @override
  String get failedLoadConversations => 'Failed to load conversations';

  @override
  String get couldNotLoadMessages =>
      'Could not load messages. Check your connection.';

  @override
  String get noMessages => 'No messages yet.\nSend the first message!';

  @override
  String get couldNotSendMessage =>
      'Could not send the message. Keep your draft and try again.';

  @override
  String get conversation => 'Conversation';

  @override
  String get newConversation => 'New conversation';

  @override
  String get selectConversation => 'Select a conversation';

  @override
  String get conversationSavedOffline =>
      'Conversation saved offline — will start on reconnect';

  @override
  String get couldNotStartConversation => 'Could not start conversation';

  @override
  String get searchPeople => 'Search people';

  @override
  String get failedLoadPeople => 'Failed to load people';

  @override
  String get noOneAvailable => 'No one available to message';

  @override
  String get noMatches => 'No matches';

  @override
  String get payViaMpesa => 'Pay via M-Pesa';

  @override
  String get amountToPay => 'Amount to Pay';

  @override
  String outstandingAmount(String amount) {
    return 'Outstanding: $amount';
  }

  @override
  String get wholeKesAmount => 'Whole KES amount';

  @override
  String get partialPaymentHint => 'You may make a partial payment';

  @override
  String invoiceLabel(String number) {
    return 'Invoice: $number';
  }

  @override
  String get mpesaPhoneNumber => 'M-Pesa Phone Number';

  @override
  String get kenyaPhoneFormat => 'Format: 254XXXXXXXXX (Kenya)';

  @override
  String get invalidKenyaPhone =>
      'Enter a valid Kenyan phone number (254XXXXXXXXX)';

  @override
  String get sendingToPhone => 'Sending to your phone...';

  @override
  String payAmountViaMpesa(String amount) {
    return 'Pay $amount via M-Pesa';
  }

  @override
  String get mpesaPromptInstruction =>
      'You will receive an M-Pesa prompt on your phone. Enter your PIN to complete the payment.';

  @override
  String get processingPayment => 'Processing Payment';

  @override
  String get paymentPending => 'Payment Pending';

  @override
  String get paymentPendingHeadline => 'Payment pending';

  @override
  String get checkYourPhone => 'Check your phone';

  @override
  String get mpesaUnknownPending =>
      'We could not confirm the final M-Pesa outcome. Your payment is still pending and can be checked again.';

  @override
  String get mpesaPromptPendingInstruction =>
      'An M-Pesa prompt has been sent to your phone.\nEnter your M-Pesa PIN to complete the payment.';

  @override
  String get pendingNotFailure =>
      'Confirmation remains pending — this is not a failure.';

  @override
  String get waitingForConfirmation => 'Waiting for confirmation...';

  @override
  String get checkStatus => 'Check Status';

  @override
  String get paymentSuccessful => 'Payment Successful';

  @override
  String get paymentFailed => 'Payment Failed';

  @override
  String get paymentReceived => 'Payment Received!';

  @override
  String get confirmationPending => 'Confirmation pending';

  @override
  String receivedAmount(String amount) {
    return 'Received: $amount';
  }

  @override
  String balanceRemaining(String amount) {
    return 'Balance remaining: $amount';
  }

  @override
  String get paidInFull => 'Paid in full';

  @override
  String receiptLabel(String number) {
    return 'Receipt: $number';
  }

  @override
  String get mpesaReceiptPending =>
      'M-Pesa has not supplied the final receipt details yet. Check again when you have a connection.';

  @override
  String get paymentCouldNotComplete =>
      'The payment could not be completed. Please try again.';

  @override
  String get paymentTryAgain => 'Try Again';

  @override
  String get backToHome => 'Back to Home';

  @override
  String maximumCharacters(int count) {
    return 'Maximum $count characters';
  }

  @override
  String get invoiceUnavailable => 'This invoice is not available for payment.';

  @override
  String get mpesaKesOnly => 'M-Pesa is available only for KES invoices.';

  @override
  String get belowWholeShilling =>
      'The balance is below the minimum whole-shilling payment.';

  @override
  String get wholeKesOnly => 'M-Pesa accepts whole KES amounts only.';

  @override
  String get positiveAmount => 'Enter a positive amount.';

  @override
  String get amountExceedsBalance =>
      'Amount cannot exceed the outstanding balance.';

  @override
  String offlineLastSynced(String age) {
    return 'Offline — last synced $age';
  }

  @override
  String get justNow => 'just now';

  @override
  String minutesAgo(int count) {
    return '${count}m ago';
  }

  @override
  String hoursAgo(int count) {
    return '${count}h ago';
  }

  @override
  String get selectClassToMarkAttendance => 'Select a class to mark attendance';

  @override
  String get attendanceAlreadyMarked => 'Attendance already marked';

  @override
  String daysAgo(int count) {
    return '${count}d ago';
  }

  @override
  String partialResultsNotice(int count) {
    return 'Showing the first $count results. More may exist.';
  }

  @override
  String get syncStatusSynchronized => 'All changes synced';

  @override
  String get syncStatusPending => 'Changes waiting to sync';

  @override
  String get syncStatusAttention => 'Changes need your attention';

  @override
  String get syncStatusUnreachable =>
      'Not synchronized: the BrightPath server is unreachable';

  @override
  String get syncStatusReview => 'Review';

  @override
  String syncStatusSemantics(String status) {
    return 'Sync status: $status';
  }

  @override
  String get syncConflictTitle => 'Sync conflict';

  @override
  String get syncConflictExplicit =>
      'These versions conflict. Both are kept until someone with current authority resolves the conflict.';

  @override
  String get syncConflictAuthoredVersion => 'Your version (authored)';

  @override
  String get syncConflictServerVersion => 'Server version';

  @override
  String get syncConflictNoServerVersion => 'No server version is recorded.';

  @override
  String get syncConflictStateOpen => 'Open conflict';

  @override
  String get syncConflictStateResolved =>
      'Resolved. Both versions are retained.';

  @override
  String get syncConflictKeepServer => 'Keep server version';

  @override
  String get syncConflictApplyAuthored => 'Apply my version';

  @override
  String get syncConflictNoGradePublish =>
      'Resolving never publishes a grade. A draft stays a draft.';

  @override
  String get syncConflictConfirmTitle => 'Resolve this conflict?';

  @override
  String syncConflictConfirmBody(int version) {
    return 'Both versions stay in the record. Resolution $version is recorded under your current authority.';
  }

  @override
  String get syncConflictResolved =>
      'Resolution recorded. Both versions are retained.';

  @override
  String get syncConflictStale =>
      'This conflict changed since you opened it. Review the latest version before resolving.';

  @override
  String get syncConflictForbidden =>
      'You no longer hold the authority to resolve this conflict.';

  @override
  String get syncConflictNotFound => 'Conflict not found.';

  @override
  String get syncConflictNotRecorded =>
      'Your choice was not recorded. Try again when the server is reachable.';

  @override
  String get syncConflictHistory => 'Resolution history';

  @override
  String get syncConflictLocalTitle => 'Conflicts on this device';

  @override
  String get syncConflictLocalEmpty => 'No conflicts on this device.';

  @override
  String syncConflictLocalKept(String table) {
    return 'Kept on this device and not sent ($table).';
  }

  @override
  String get syncConflictLocalNoServerId =>
      'The server conflict record for this change is not yet available on this device.';

  @override
  String get syncActionNotEnabled =>
      'This action is not enabled for this release.';

  @override
  String get syncRepairTitle => 'Sync repair';

  @override
  String syncRepairUnsyncedCount(int count) {
    return '$count unsynced changes on this device';
  }

  @override
  String syncRepairRecoveryPoint(String point) {
    return 'Recovery point: changes made on this device since $point are not on the server.';
  }

  @override
  String get syncRepairRecoveryPointNone =>
      'Recovery point: every change from this account has reached the server.';

  @override
  String get syncRepairRpoHeading => 'What can be recovered';

  @override
  String get syncRepairAttentionHeading => 'Needs attention';

  @override
  String get syncRepairNoAttention => 'Nothing needs attention.';

  @override
  String get syncRepairExport => 'Copy details';

  @override
  String get syncRepairExportDone => 'Details copied';

  @override
  String get syncRepairExportUnavailable => 'Details unavailable';

  @override
  String get syncRepairQuarantine => 'Quarantine';

  @override
  String get syncRepairReset => 'Delete failed changes';

  @override
  String get syncRepairResetWarningTitle => 'Delete unsynced changes?';

  @override
  String get syncRepairResetConfirm => 'Delete';

  @override
  String get syncRepairCancel => 'Cancel';

  @override
  String get syncRepairAdvisoryFailed =>
      'Nothing was deleted: the server did not acknowledge the reset.';

  @override
  String syncRepairDone(int count) {
    return '$count changes deleted from this device.';
  }

  @override
  String syncRepairLocked(int count) {
    return '$count changes belong to another account on this device. They stay locked and are never sent or deleted here.';
  }

  @override
  String get syncNextNone => 'Waiting to send';

  @override
  String get syncNextRetryWhenOnline =>
      'Will retry when the server is reachable';

  @override
  String get syncNextRetryLater => 'Will retry shortly';

  @override
  String get syncNextSignInAgain => 'Sign in again to send this change';

  @override
  String get syncNextReviewConflict => 'Review the conflict';

  @override
  String get syncNextReconcile =>
      'Checking whether the server received this change';

  @override
  String get syncNextCopyThenDiscard => 'Copy the details, then decide';

  @override
  String messageCustodyRetained(int count) {
    return '$count messages are saved on this device and not yet sent.';
  }

  @override
  String messageCustodyLocked(int count) {
    return '$count messages from another account on this device are locked. They are not shown, sent or deleted.';
  }

  @override
  String get messageCustodyOpenRepair => 'Open sync repair';
}
