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

/// The translations for Swahili (`sw`).
class AppLocalizationsSw extends AppLocalizations {
  AppLocalizationsSw([String locale = 'sw']) : super(locale);

  @override
  String get appTitle => 'BrightPath';

  @override
  String get clinic => 'Kliniki';

  @override
  String get schoolClinic => 'Kliniki ya shule';

  @override
  String get worksOfflineSync =>
      'Inafanya kazi nje ya mtandao — inasawazisha ikiunganishwa';

  @override
  String get todaysVisits => 'Ziara za leo';

  @override
  String get viewAll => 'Tazama zote';

  @override
  String get noVisitsToday => 'Bado hakuna ziara iliyowekwa leo.';

  @override
  String visitsToday(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Ziara $count leo',
      one: 'Ziara 1 leo',
    );
    return '$_temp0';
  }

  @override
  String get goodMorning => 'Habari za asubuhi';

  @override
  String get goodAfternoon => 'Habari za mchana';

  @override
  String get goodEvening => 'Habari za jioni';

  @override
  String get attendance => 'Mahudhurio';

  @override
  String get grades => 'Daraja';

  @override
  String get failedLoadGrades => 'Imeshindikana kupakia alama';

  @override
  String get noGradesAvailable => 'Bado hakuna alama';

  @override
  String get subjectFallback => 'Somo';

  @override
  String get messages => 'Ujumbe';

  @override
  String get timetable => 'Ratiba';

  @override
  String get settings => 'Mipangilio';

  @override
  String get offline => 'Nje ya mtandao';

  @override
  String get syncPending => 'Inasawazisha...';

  @override
  String get savedOffline => 'Imehifadhiwa nje ya mtandao';

  @override
  String changesNeedReview(int count) {
    return 'Mabadiliko $count yanahitaji ukaguzi — kuna toleo jipya la seva';
  }

  @override
  String get offlineChangesSync =>
      'Nje ya mtandao — mabadiliko yatasawazishwa ikiunganishwa';

  @override
  String changesSyncing(int count) {
    return 'Inasawazisha mabadiliko $count...';
  }

  @override
  String syncFailures(int count) {
    return 'Usawazishaji $count umeshindwa';
  }

  @override
  String get allSynced => 'Yote yamesawazishwa';

  @override
  String get retry => 'Jaribu tena';

  @override
  String get cancel => 'Ghairi';

  @override
  String get save => 'Hifadhi';

  @override
  String get search => 'Tafuta';

  @override
  String get noData => 'Hakuna data';

  @override
  String get dashboard => 'Dashibodi';

  @override
  String get students => 'Wanafunzi';

  @override
  String get teachers => 'Walimu';

  @override
  String get parents => 'Wazazi';

  @override
  String get classes => 'Madarasa';

  @override
  String get subjects => 'Masomo';

  @override
  String get fees => 'Ada';

  @override
  String studentFees(String name) {
    return '$name — Ada';
  }

  @override
  String get failedLoadFees => 'Imeshindikana kupakia ada';

  @override
  String get noOutstandingFees => 'Hakuna ada inayodaiwa';

  @override
  String get totalOutstanding => 'Jumla inayodaiwa';

  @override
  String get balanceDue => 'Salio linalodaiwa';

  @override
  String get invoicePending => 'INASUBIRI';

  @override
  String get invoicePartial => 'SEHEMU';

  @override
  String get invoiceOverdue => 'IMEPITWA';

  @override
  String get invoicePaid => 'IMELIPWA';

  @override
  String get reports => 'Ripoti';

  @override
  String get notifications => 'Arifa';

  @override
  String get profile => 'Wasifu';

  @override
  String get logout => 'Ondoka';

  @override
  String get login => 'Ingia';

  @override
  String get email => 'Barua pepe';

  @override
  String get password => 'Nenosiri';

  @override
  String get forgotPassword => 'Umesahau nenosiri?';

  @override
  String get welcome => 'Karibu';

  @override
  String get loading => 'Inapakia...';

  @override
  String get error => 'Hitilafu';

  @override
  String get tryAgain => 'Jaribu tena';

  @override
  String get delete => 'Futa';

  @override
  String get edit => 'Hariri';

  @override
  String get add => 'Ongeza';

  @override
  String get confirm => 'Thibitisha';

  @override
  String get close => 'Funga';

  @override
  String get yes => 'Ndiyo';

  @override
  String get no => 'Hapana';

  @override
  String get savedOfflineWillSync =>
      'Imehifadhiwa nje ya mtandao — itasawazishwa mtandao ukipatikana';

  @override
  String get saving => 'Inahifadhi...';

  @override
  String get failedLoadClasses => 'Imeshindwa kupakia madarasa';

  @override
  String get failedLoadStudents => 'Imeshindwa kupakia wanafunzi';

  @override
  String get checkConnectionTryAgain =>
      'Angalia muunganisho wako kisha ujaribu tena.';

  @override
  String todayDate(String date) {
    return 'Leo — $date';
  }

  @override
  String capacityCount(int count) {
    return 'nafasi $count';
  }

  @override
  String get done => 'Imekamilika';

  @override
  String get allPresent => 'Wote wapo';

  @override
  String get present => 'Yupo';

  @override
  String get absent => 'Hayupo';

  @override
  String get late => 'Amechelewa';

  @override
  String get excused => 'Ameruhusiwa';

  @override
  String attendanceCountSummary(int presentCount, int absentCount) {
    return '$presentCount wapo · $absentCount hawapo';
  }

  @override
  String get saveAttendance => 'Hifadhi mahudhurio';

  @override
  String get searchStudents => 'Tafuta wanafunzi...';

  @override
  String attendanceSavedSummary(int presentCount, int absentCount) {
    return 'Mahudhurio yamehifadhiwa — $presentCount wapo, $absentCount hawapo';
  }

  @override
  String get undo => 'Tengua';

  @override
  String get failedSaveAttendance =>
      'Imeshindwa kuhifadhi mahudhurio. Angalia muunganisho kisha ujaribu tena.';

  @override
  String get enterGrades => 'Weka alama';

  @override
  String enterGradesForClass(String className) {
    return 'Weka alama — $className';
  }

  @override
  String get gradesSavedOffline =>
      'Alama zimehifadhiwa nje ya mtandao — zitasawazishwa mtandao ukipatikana';

  @override
  String gradesSavedCount(int count) {
    return 'Alama zimehifadhiwa kwa wanafunzi $count';
  }

  @override
  String get failedSaveGrades => 'Imeshindwa kuhifadhi alama';

  @override
  String get selectClassAssessment => 'Chagua darasa na tathmini ili kuanza';

  @override
  String get selectAssessment => 'Chagua tathmini';

  @override
  String get selectAssessmentLabel => 'Chagua tathmini';

  @override
  String get noStudentsEnrolled => 'Hakuna wanafunzi walioandikishwa';

  @override
  String get selectClass => 'Chagua darasa';

  @override
  String get noAssessmentsForClass => 'Hakuna tathmini za darasa hili';

  @override
  String assessmentOption(String name, String subject, int maxMarks) {
    return '$name (${subject}kiwango cha juu: $maxMarks)';
  }

  @override
  String studentsGraded(int filledCount, int totalCount) {
    return 'Wanafunzi $filledCount kati ya $totalCount wamewekewa alama';
  }

  @override
  String get saveGrades => 'Hifadhi alama';

  @override
  String get addRemarks => 'Ongeza maoni';

  @override
  String get gradeNotEntered => 'Haijaingizwa';

  @override
  String get optionalRemarks => 'Maoni ya hiari...';

  @override
  String get mondayShort => 'Jtn';

  @override
  String get tuesdayShort => 'Jnn';

  @override
  String get wednesdayShort => 'Jtn';

  @override
  String get thursdayShort => 'Alh';

  @override
  String get fridayShort => 'Ijm';

  @override
  String get saturdayShort => 'Jms';

  @override
  String get sundayShort => 'Jpl';

  @override
  String get failedLoadTimetable => 'Imeshindwa kupakia ratiba';

  @override
  String get noClassesScheduled => 'Hakuna vipindi vilivyopangwa';

  @override
  String get classFallback => 'Kipindi';

  @override
  String get logClinicVisit => 'Rekodi ziara ya kliniki';

  @override
  String get studentRequired => 'Mwanafunzi *';

  @override
  String get searchStudentHint => 'Tafuta kwa jina au namba ya usajili';

  @override
  String get selectStudentFromList =>
      'Tafuta na uchague mwanafunzi kwenye orodha';

  @override
  String get complaintRequiredLabel => 'Tatizo *';

  @override
  String get complaintRequired => 'Tatizo linahitajika';

  @override
  String get diagnosis => 'Utambuzi';

  @override
  String get treatment => 'Matibabu';

  @override
  String get temperatureCelsius => 'Joto (°C)';

  @override
  String get enterNumberCelsius => 'Weka namba (°C)';

  @override
  String get temperatureRange => 'Joto lazima liwe kati ya 25 na 45 °C';

  @override
  String get status => 'Hali';

  @override
  String get returnToClass => 'Rudi darasani';

  @override
  String get saveVisit => 'Hifadhi ziara';

  @override
  String get underObservation => 'Chini ya uangalizi';

  @override
  String get discharged => 'Ameruhusiwa kuondoka';

  @override
  String get admitted => 'Amelazwa';

  @override
  String get referred => 'Ameelekezwa';

  @override
  String get clinicVisitSaved => 'Ziara ya kliniki imehifadhiwa';

  @override
  String get clinicVisits => 'Ziara za kliniki';

  @override
  String get logVisit => 'Weka ziara';

  @override
  String get clinicVisit => 'Ziara ya kliniki';

  @override
  String get noClinicVisits => 'Bado hakuna ziara za kliniki';

  @override
  String get logVisitHint =>
      'Gusa \"Weka ziara\" kurekodi ziara ya mwanafunzi.';

  @override
  String get syncFailed => 'Usawazishaji umeshindwa';

  @override
  String get needsReview => 'Inahitaji ukaguzi';

  @override
  String get pendingSync => 'Inasubiri kusawazishwa';

  @override
  String get couldNotSaveClinicVisit =>
      'Imeshindwa kuhifadhi ziara ya kliniki. Angalia taarifa kisha ujaribu tena.';

  @override
  String get closeAttachment => 'Funga';

  @override
  String get attachImage => 'Ambatisha picha';

  @override
  String get typeMessage => 'Andika ujumbe...';

  @override
  String get sendPhoto => 'Tuma picha';

  @override
  String get choosePhoto =>
      'Gusa kisanduku kuchagua picha kutoka kamera au maktaba ya picha.';

  @override
  String get noConversations => 'Hakuna mazungumzo bado';

  @override
  String get startConversationHint =>
      'Anzisha mazungumzo kwa kitufe cha kuandika';

  @override
  String get failedLoadConversations => 'Imeshindwa kupakia mazungumzo';

  @override
  String get couldNotLoadMessages =>
      'Imeshindwa kupakia ujumbe. Angalia muunganisho wako.';

  @override
  String get noMessages => 'Hakuna ujumbe bado.\nTuma ujumbe wa kwanza!';

  @override
  String get couldNotSendMessage =>
      'Imeshindwa kutuma ujumbe. Hifadhi rasimu yako kisha ujaribu tena.';

  @override
  String get conversation => 'Mazungumzo';

  @override
  String get newConversation => 'Mazungumzo mapya';

  @override
  String get selectConversation => 'Chagua mazungumzo';

  @override
  String get conversationSavedOffline =>
      'Mazungumzo yamehifadhiwa nje ya mtandao — yataanza mtandao ukirudi';

  @override
  String get couldNotStartConversation => 'Haikuwezekana kuanzisha mazungumzo';

  @override
  String get searchPeople => 'Tafuta watu';

  @override
  String get failedLoadPeople => 'Imeshindikana kupakia watu';

  @override
  String get noOneAvailable => 'Hakuna mtu anayepatikana kwa ujumbe';

  @override
  String get noMatches => 'Hakuna matokeo';

  @override
  String get payViaMpesa => 'Lipa kwa M-Pesa';

  @override
  String get amountToPay => 'Kiasi cha kulipa';

  @override
  String outstandingAmount(String amount) {
    return 'Deni: $amount';
  }

  @override
  String get wholeKesAmount => 'Kiasi kamili cha KES';

  @override
  String get partialPaymentHint => 'Unaweza kulipa sehemu ya deni';

  @override
  String invoiceLabel(String number) {
    return 'Ankara: $number';
  }

  @override
  String get mpesaPhoneNumber => 'Namba ya simu ya M-Pesa';

  @override
  String get kenyaPhoneFormat => 'Muundo: 254XXXXXXXXX (Kenya)';

  @override
  String get invalidKenyaPhone => 'Weka namba halali ya Kenya (254XXXXXXXXX)';

  @override
  String get sendingToPhone => 'Inatuma kwenye simu yako...';

  @override
  String payAmountViaMpesa(String amount) {
    return 'Lipa $amount kwa M-Pesa';
  }

  @override
  String get mpesaPromptInstruction =>
      'Utapokea ombi la M-Pesa kwenye simu yako. Weka PIN yako kukamilisha malipo.';

  @override
  String get processingPayment => 'Inachakata malipo';

  @override
  String get paymentPending => 'Malipo yanasubiri';

  @override
  String get paymentPendingHeadline => 'Malipo yanasubiri';

  @override
  String get checkYourPhone => 'Angalia simu yako';

  @override
  String get mpesaUnknownPending =>
      'Hatukuweza kuthibitisha matokeo ya mwisho ya M-Pesa. Malipo yako bado yanasubiri na yanaweza kukaguliwa tena.';

  @override
  String get mpesaPromptPendingInstruction =>
      'Ombi la M-Pesa limetumwa kwenye simu yako.\nWeka PIN yako ya M-Pesa kukamilisha malipo.';

  @override
  String get pendingNotFailure =>
      'Uthibitisho bado unasubiri — hii si kushindwa.';

  @override
  String get waitingForConfirmation => 'Inasubiri uthibitisho...';

  @override
  String get checkStatus => 'Angalia hali';

  @override
  String get paymentSuccessful => 'Malipo yamefanikiwa';

  @override
  String get paymentFailed => 'Malipo yameshindwa';

  @override
  String get paymentReceived => 'Malipo yamepokelewa!';

  @override
  String get confirmationPending => 'Uthibitisho unasubiri';

  @override
  String receivedAmount(String amount) {
    return 'Imepokelewa: $amount';
  }

  @override
  String balanceRemaining(String amount) {
    return 'Salio lililobaki: $amount';
  }

  @override
  String get paidInFull => 'Imelipwa kikamilifu';

  @override
  String receiptLabel(String number) {
    return 'Risiti: $number';
  }

  @override
  String get mpesaReceiptPending =>
      'M-Pesa bado haijatoa maelezo ya mwisho ya risiti. Angalia tena ukiwa na muunganisho.';

  @override
  String get paymentCouldNotComplete =>
      'Malipo hayakuweza kukamilika. Tafadhali jaribu tena.';

  @override
  String get paymentTryAgain => 'Jaribu tena';

  @override
  String get backToHome => 'Rudi mwanzo';

  @override
  String maximumCharacters(int count) {
    return 'Herufi zisizozidi $count';
  }

  @override
  String get invoiceUnavailable => 'Ankara hii haipatikani kwa malipo.';

  @override
  String get mpesaKesOnly => 'M-Pesa inapatikana kwa ankara za KES pekee.';

  @override
  String get belowWholeShilling =>
      'Salio ni chini ya kiwango cha chini cha shilingi nzima.';

  @override
  String get wholeKesOnly => 'M-Pesa inakubali kiasi kamili cha KES pekee.';

  @override
  String get positiveAmount => 'Weka kiasi kikubwa kuliko sifuri.';

  @override
  String get amountExceedsBalance => 'Kiasi hakiwezi kuzidi salio linalodaiwa.';

  @override
  String offlineLastSynced(String age) {
    return 'Nje ya mtandao — ilisawazishwa mwisho $age';
  }

  @override
  String get justNow => 'sasa hivi';

  @override
  String minutesAgo(int count) {
    return 'dakika $count zilizopita';
  }

  @override
  String hoursAgo(int count) {
    return 'saa $count zilizopita';
  }

  @override
  String get selectClassToMarkAttendance => 'Chagua darasa kuweka mahudhurio';

  @override
  String get attendanceAlreadyMarked => 'Mahudhurio tayari yamewekwa';

  @override
  String daysAgo(int count) {
    return 'siku $count zilizopita';
  }

  @override
  String partialResultsNotice(int count) {
    return 'Inaonyesha matokeo $count ya kwanza. Huenda mengine yapo.';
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
  String get logoutSyncFirst => 'Sawazisha kwanza';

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
  String get payerTitle => 'Malipo yako';

  @override
  String get payerLoading => 'Inapakia malipo yako';

  @override
  String get payerFeeAmount => 'Kiasi cha ada';

  @override
  String get payerPendingLabel => 'Uthibitisho unasubiriwa';

  @override
  String get payerPendingGuidance =>
      'Tunakagua malipo haya. Hii inaweza kuchukua dakika chache. Usilipe tena.';

  @override
  String get payerWaitingLabel => 'Inasubiri mtoa huduma';

  @override
  String get payerWaitingGuidance =>
      'Malipo haya yameanzishwa na yanasubiri mtoa huduma. Usilipe tena.';

  @override
  String get payerFailedLabel => 'Hayakukamilika';

  @override
  String get payerFailedGuidance =>
      'Mtoa huduma ameripoti kuwa malipo haya hayakukamilika. Uliza ofisi ya shule kabla ya kulipa tena.';

  @override
  String get payerUnknownLabel => 'Hali haipatikani';

  @override
  String get payerUnknownGuidance =>
      'Hatuwezi kuonyesha hali hii sasa. Usilipe tena; uliza ofisi ya shule.';

  @override
  String get payerAlternativesTitle => 'Njia nyingine za kupata msaada';

  @override
  String get payerAlternativeOffice =>
      'Uliza ofisi ya shule kuhusu njia nyingine za kulipa.';

  @override
  String get payerAlternativeHelp =>
      'Mwombe mtu wa ofisi ya shule msaada. Huhitaji kusoma skrini hii ili upate msaada.';

  @override
  String get payerCheckAgain => 'Angalia tena';

  @override
  String get payerFinish => 'Maliza na ufute skrini hii';

  @override
  String get payerClearedTitle => 'Skrini hii imefutwa';

  @override
  String get payerClearedBody =>
      'Hakuna chochote kuhusu malipo yako kinachohifadhiwa kwenye kifaa hiki.';

  @override
  String get payerAmountUnavailable => 'Kiasi hakipatikani';
}
