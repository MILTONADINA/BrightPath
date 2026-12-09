// gen-l10n's header-file option keeps the generated delegate list on the
// standalone design libraries without hand-editing generated output.
/// Native delegate sources are [GlobalMaterialLocalizations.delegate] and
/// [GlobalCupertinoLocalizations.delegate], shared by all generated locales.
library;

import 'package:brightpath/l10n/material_delegate.dart'
    as GlobalMaterialLocalizations;
import 'package:brightpath/l10n/cupertino_delegate.dart'
    as GlobalCupertinoLocalizations;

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
  String get gradeNotEntered => 'Not entered';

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
  String get timetableNoPublishedVersion => 'No timetable published yet';

  @override
  String get timetableUnavailableTitle => 'Timetable unavailable';

  @override
  String get timetableUnavailableBody =>
      'This timetable is not available to you right now.';

  @override
  String get timetableLockedTitle => 'Timetable locked';

  @override
  String get timetableLockedBody =>
      'Your access to this timetable changed, so it was removed from this device.';

  @override
  String get timetableExpiredTitle => 'Expired - reconnect to refresh';

  @override
  String get timetableExpiredBody =>
      'This timetable expired offline. Connect to refresh.';

  @override
  String get timetableWithdrawnTitle => 'There is no current timetable';

  @override
  String timetableWithdrawnOn(String date) {
    return 'This timetable was withdrawn on $date.';
  }

  @override
  String timetableWithdrawalScheduled(String date) {
    return 'This timetable will be withdrawn on $date.';
  }

  @override
  String timetableReplacedOn(String date) {
    return 'This timetable was replaced on $date. You are seeing the new one.';
  }

  @override
  String timetableVersionLabel(int number, String timezone) {
    return 'Version $number · $timezone';
  }

  @override
  String timetablePublishedLabel(String timezone) {
    return 'Published timetable · $timezone';
  }

  @override
  String timetableLastUpdated(String age) {
    return 'Last updated $age';
  }

  @override
  String get timetableMayBeOutdated => 'This copy may be out of date.';

  @override
  String timetableDstNote(String date, String timezone) {
    return 'Clocks change on $date. Times shown are school time ($timezone).';
  }

  @override
  String timetableSlotSemantics(
      String subject, String room, String start, String end) {
    return '$subject, $room, $start to $end';
  }

  @override
  String timetableSlotSemanticsNoRoom(
      String subject, String start, String end) {
    return '$subject, $start to $end';
  }

  @override
  String get offlineSectionTitle => 'Works offline';

  @override
  String get offlineSectionIntro =>
      'Only the tasks listed here can be used without a connection.';

  @override
  String get offlineSectionEmpty =>
      'Nothing works offline in this release. Your work is saved only when you are connected.';

  @override
  String get offlineStatusReady => 'Ready';

  @override
  String offlineStatusQueued(int count) {
    return '$count waiting to sync';
  }

  @override
  String get offlineStatusNeedsAttention => 'Needs attention';

  @override
  String get offlineStatusNeedsConnection => 'Needs a connection to finish.';

  @override
  String get offlinePendingReconciliation =>
      'Pending reconciliation until the school\'s records confirm it.';

  @override
  String get offlineOperationAttendance => 'Attendance';

  @override
  String get offlineOperationGrades => 'Grades';

  @override
  String get offlineOperationClinicVisits => 'Clinic visits';

  @override
  String get offlineOperationSecurityRounds => 'Security rounds';

  @override
  String get offlineOperationIncidents => 'Incident reports';

  @override
  String get offlineOperationConversations => 'New conversations';

  @override
  String get offlineOperationMessages => 'Messages';

  @override
  String get offlineOperationFileUploads => 'File uploads';

  @override
  String get offlineOperationFeePayment => 'Fee payment';

  @override
  String get offlineOperationOther => 'School task';

  @override
  String get profileUnavailableTitle =>
      'This is not available for your school profile';

  @override
  String get profileUnavailableBody =>
      'Contact your administrator if you need it.';

  @override
  String get profileUnavailableContactAdmin => 'Contact your administrator';

  @override
  String get profileUnavailableGoHome => 'Go to home';

  @override
  String get profileUnavailableSemantics =>
      'Not available for your school profile';

  @override
  String get syncProfileUnavailableNote =>
      'Not available for your school profile. Your work is kept; it has not been saved.';

  @override
  String get offlineEntryLabel => 'Offline';

  @override
  String get offlineEntrySemantics => 'Open the Offline section';

  @override
  String get timetableLoading => 'Loading timetable';

  @override
  String get timetableSubjectFallback => 'Subject';

  @override
  String get timetableRoomFallback => 'Room';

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
  String get logoutSyncFirst => 'Sync first';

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

  @override
  String get payerTitle => 'Your payment';

  @override
  String get payerLoading => 'Loading your payment';

  @override
  String get payerFeeAmount => 'Fee amount';

  @override
  String get payerPendingLabel => 'Reconciliation pending';

  @override
  String get payerPendingGuidance =>
      'We are checking this payment. This can take a few minutes. Do not pay again.';

  @override
  String get payerWaitingLabel => 'Waiting for the provider';

  @override
  String get payerWaitingGuidance =>
      'This payment has been started and is waiting for the provider. Do not pay again.';

  @override
  String get payerFailedLabel => 'Not completed';

  @override
  String get payerFailedGuidance =>
      'The provider reported that this payment did not complete. Ask the school office before paying again.';

  @override
  String get payerUnknownLabel => 'Status unavailable';

  @override
  String get payerUnknownGuidance =>
      'We cannot show this status right now. Do not pay again; ask the school office.';

  @override
  String get payerAlternativesTitle => 'Other ways to get help';

  @override
  String get payerAlternativeOffice =>
      'Ask the school office about other ways to pay.';

  @override
  String get payerAlternativeHelp =>
      'Ask a person at the school office for help. You do not need to read this screen to get help.';

  @override
  String get payerCheckAgain => 'Check again';

  @override
  String get payerFinish => 'Finish and clear this screen';

  @override
  String get payerClearedTitle => 'This screen is cleared';

  @override
  String get payerClearedBody =>
      'Nothing about your payment is kept on this device.';

  @override
  String get payerAmountUnavailable => 'Amount unavailable';
}
