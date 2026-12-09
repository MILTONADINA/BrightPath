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

/// The translations for Hausa (`ha`).
class AppLocalizationsHa extends AppLocalizations {
  AppLocalizationsHa([String locale = 'ha']) : super(locale);

  @override
  String get appTitle => 'BrightPath';

  @override
  String get clinic => 'Asibiti';

  @override
  String get schoolClinic => 'Asibitin makaranta';

  @override
  String get worksOfflineSync =>
      'Yana aiki ba tare da haɗi ba — yana daidaitawa idan an haɗa';

  @override
  String get todaysVisits => 'Ziyarar yau';

  @override
  String get viewAll => 'Duba duka';

  @override
  String get noVisitsToday => 'Ba a rubuta wata ziyara yau ba tukuna.';

  @override
  String visitsToday(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Ziyara $count yau',
      one: 'Ziyara 1 yau',
    );
    return '$_temp0';
  }

  @override
  String get goodMorning => 'Ina kwana';

  @override
  String get goodAfternoon => 'Ina wuni';

  @override
  String get goodEvening => 'Ina yini';

  @override
  String get attendance => 'Halarta';

  @override
  String get grades => 'Maki';

  @override
  String get failedLoadGrades => 'Ba a iya loda maki ba';

  @override
  String get noGradesAvailable => 'Babu maki tukuna';

  @override
  String get subjectFallback => 'Darasi';

  @override
  String get messages => 'Saƙonni';

  @override
  String get timetable => 'Jadawalin lokaci';

  @override
  String get settings => 'Saituna';

  @override
  String get offline => 'Babu intanet';

  @override
  String get syncPending => 'Ana daidaitawa...';

  @override
  String get savedOffline => 'An adana ba tare da intanet ba';

  @override
  String changesNeedReview(int count) {
    return 'Canje-canje $count na buƙatar dubawa — akwai sabon sigar uwar garke';
  }

  @override
  String get offlineChangesSync =>
      'Babu haɗi — canje-canje za su daidaita idan an haɗa';

  @override
  String changesSyncing(int count) {
    return 'Ana daidaita canje-canje $count...';
  }

  @override
  String syncFailures(int count) {
    return 'Gazawar daidaitawa $count';
  }

  @override
  String get allSynced => 'An daidaita komai';

  @override
  String get retry => 'Sake gwadawa';

  @override
  String get cancel => 'Soke';

  @override
  String get save => 'Ajiye';

  @override
  String get search => 'Bincika';

  @override
  String get noData => 'Babu bayanai';

  @override
  String get dashboard => 'Allon gudanarwa';

  @override
  String get students => 'Ɗalibai';

  @override
  String get teachers => 'Malamai';

  @override
  String get parents => 'Iyaye';

  @override
  String get classes => 'Azuzuwa';

  @override
  String get subjects => 'Darussa';

  @override
  String get fees => 'Kuɗin makaranta';

  @override
  String studentFees(String name) {
    return '$name — Kuɗin makaranta';
  }

  @override
  String get failedLoadFees => 'Ba a iya loda kuɗin makaranta ba';

  @override
  String get noOutstandingFees => 'Babu bashin kuɗin makaranta';

  @override
  String get totalOutstanding => 'Jimillar bashi';

  @override
  String get balanceDue => 'Ragowar bashi';

  @override
  String get invoicePending => 'ANA JIRA';

  @override
  String get invoicePartial => 'AN BIYA WANI SASHE';

  @override
  String get invoiceOverdue => 'YA WUCE LOKACI';

  @override
  String get invoicePaid => 'AN BIYA';

  @override
  String get reports => 'Rahotanni';

  @override
  String get notifications => 'Sanarwa';

  @override
  String get profile => 'Bayanan martaba';

  @override
  String get logout => 'Fita';

  @override
  String get login => 'Shiga';

  @override
  String get email => 'Imel';

  @override
  String get password => 'Kalmar sirri';

  @override
  String get forgotPassword => 'Ka manta kalmar sirri?';

  @override
  String get welcome => 'Barka da zuwa';

  @override
  String get loading => 'Ana lodawa...';

  @override
  String get error => 'Kuskure';

  @override
  String get tryAgain => 'Sake gwadawa';

  @override
  String get delete => 'Share';

  @override
  String get edit => 'Gyara';

  @override
  String get add => 'Ƙara';

  @override
  String get confirm => 'Tabbatar';

  @override
  String get close => 'Rufe';

  @override
  String get yes => 'Eh';

  @override
  String get no => 'A\'a';

  @override
  String get savedOfflineWillSync =>
      'An adana ba tare da intanet ba — za a daidaita idan an haɗu';

  @override
  String get saving => 'Ana ajiyewa...';

  @override
  String get failedLoadClasses => 'An kasa loda azuzuwa';

  @override
  String get failedLoadStudents => 'An kasa loda ɗalibai';

  @override
  String get checkConnectionTryAgain =>
      'Duba haɗin intanet ɗinka sannan ka sake gwadawa.';

  @override
  String todayDate(String date) {
    return 'Yau — $date';
  }

  @override
  String capacityCount(int count) {
    return 'iyaka $count';
  }

  @override
  String get done => 'An gama';

  @override
  String get allPresent => 'Duka sun halarta';

  @override
  String get present => 'Ya halarta';

  @override
  String get absent => 'Bai halarta ba';

  @override
  String get late => 'Ya makara';

  @override
  String get excused => 'An ba da uzuri';

  @override
  String attendanceCountSummary(int presentCount, int absentCount) {
    return '$presentCount sun halarta · $absentCount ba su halarta ba';
  }

  @override
  String get saveAttendance => 'Ajiye halarta';

  @override
  String get searchStudents => 'Bincika ɗalibai...';

  @override
  String attendanceSavedSummary(int presentCount, int absentCount) {
    return 'An ajiye halarta — $presentCount sun halarta, $absentCount ba su halarta ba';
  }

  @override
  String get undo => 'Mayar';

  @override
  String get failedSaveAttendance =>
      'An kasa ajiye halarta. Duba haɗinka sannan ka sake gwadawa.';

  @override
  String get enterGrades => 'Shigar da maki';

  @override
  String enterGradesForClass(String className) {
    return 'Shigar da maki — $className';
  }

  @override
  String get gradesSavedOffline =>
      'An ajiye maki ba tare da intanet ba — za a daidaita idan an haɗu';

  @override
  String gradesSavedCount(int count) {
    return 'An ajiye maki na ɗalibai $count';
  }

  @override
  String get failedSaveGrades => 'An kasa ajiye maki';

  @override
  String get selectClassAssessment => 'Zaɓi aji da jarabawa don farawa';

  @override
  String get selectAssessment => 'Zaɓi jarabawa';

  @override
  String get selectAssessmentLabel => 'Zaɓi jarabawa';

  @override
  String get noStudentsEnrolled => 'Babu ɗalibai da aka yi wa rajista';

  @override
  String get selectClass => 'Zaɓi aji';

  @override
  String get noAssessmentsForClass => 'Babu jarabawa ga wannan aji';

  @override
  String assessmentOption(String name, String subject, int maxMarks) {
    return '$name (${subject}mafi yawa: $maxMarks)';
  }

  @override
  String studentsGraded(int filledCount, int totalCount) {
    return 'An ba ɗalibai $filledCount cikin $totalCount maki';
  }

  @override
  String get saveGrades => 'Ajiye maki';

  @override
  String get addRemarks => 'Ƙara bayani';

  @override
  String get gradeNotEntered => 'Ba a shigar ba';

  @override
  String get optionalRemarks => 'Bayani na zaɓi...';

  @override
  String get mondayShort => 'Lit';

  @override
  String get tuesdayShort => 'Tal';

  @override
  String get wednesdayShort => 'Lar';

  @override
  String get thursdayShort => 'Alh';

  @override
  String get fridayShort => 'Jum';

  @override
  String get saturdayShort => 'Asa';

  @override
  String get sundayShort => 'Lah';

  @override
  String get failedLoadTimetable => 'An kasa loda jadawalin lokaci';

  @override
  String get noClassesScheduled => 'Babu darussan da aka tsara';

  @override
  String get classFallback => 'Darasi';

  @override
  String get logClinicVisit => 'Rubuta ziyarar asibiti';

  @override
  String get studentRequired => 'Ɗalibi *';

  @override
  String get searchStudentHint => 'Bincika da suna ko lambar shiga';

  @override
  String get selectStudentFromList => 'Bincika ka zaɓi ɗalibi daga jerin';

  @override
  String get complaintRequiredLabel => 'Korafi *';

  @override
  String get complaintRequired => 'Ana buƙatar korafi';

  @override
  String get diagnosis => 'Gano cuta';

  @override
  String get treatment => 'Magani';

  @override
  String get temperatureCelsius => 'Zafin jiki (°C)';

  @override
  String get enterNumberCelsius => 'Shigar da lamba (°C)';

  @override
  String get temperatureRange =>
      'Zafin jiki dole ya kasance tsakanin 25 da 45 °C';

  @override
  String get status => 'Matsayi';

  @override
  String get returnToClass => 'Komawa aji';

  @override
  String get saveVisit => 'Ajiye ziyara';

  @override
  String get underObservation => 'Ana sa ido';

  @override
  String get discharged => 'An sallama';

  @override
  String get admitted => 'An kwantar';

  @override
  String get referred => 'An tura';

  @override
  String get clinicVisitSaved => 'An ajiye ziyarar asibiti';

  @override
  String get clinicVisits => 'Ziyarar asibiti';

  @override
  String get logVisit => 'Rubuta ziyara';

  @override
  String get clinicVisit => 'Ziyarar asibiti';

  @override
  String get noClinicVisits => 'Babu ziyarar asibiti tukuna';

  @override
  String get logVisitHint =>
      'Taɓa \"Rubuta ziyara\" don rubuta ziyarar ɗalibi.';

  @override
  String get syncFailed => 'Daidaitawa ta gaza';

  @override
  String get needsReview => 'Yana buƙatar dubawa';

  @override
  String get pendingSync => 'Ana jiran daidaitawa';

  @override
  String get couldNotSaveClinicVisit =>
      'An kasa ajiye ziyarar asibiti. Duba bayanan sannan ka sake gwadawa.';

  @override
  String get closeAttachment => 'Rufe';

  @override
  String get attachImage => 'Haɗa hoto';

  @override
  String get typeMessage => 'Rubuta saƙo...';

  @override
  String get sendPhoto => 'Aika hoto';

  @override
  String get choosePhoto =>
      'Taɓa akwatin don zaɓar hoto daga kamara ko kundin hotuna.';

  @override
  String get noConversations => 'Babu tattaunawa tukuna';

  @override
  String get startConversationHint =>
      'Fara sabuwar tattaunawa da maɓallin rubutu';

  @override
  String get failedLoadConversations => 'An kasa loda tattaunawa';

  @override
  String get couldNotLoadMessages => 'An kasa loda saƙonni. Duba haɗinka.';

  @override
  String get noMessages => 'Babu saƙonni tukuna.\nAika saƙon farko!';

  @override
  String get couldNotSendMessage =>
      'An kasa aika saƙon. Riƙe daftarin sannan ka sake gwadawa.';

  @override
  String get conversation => 'Tattaunawa';

  @override
  String get newConversation => 'Sabuwar tattaunawa';

  @override
  String get selectConversation => 'Zaɓi tattaunawa';

  @override
  String get conversationSavedOffline =>
      'An adana tattaunawar ba tare da haɗi ba — za ta fara idan haɗi ya dawo';

  @override
  String get couldNotStartConversation => 'Ba a iya fara tattaunawa ba';

  @override
  String get searchPeople => 'Nemo mutane';

  @override
  String get failedLoadPeople => 'Ba a iya loda mutane ba';

  @override
  String get noOneAvailable => 'Babu wanda yake samuwa don aika saƙo';

  @override
  String get noMatches => 'Babu sakamako';

  @override
  String get payViaMpesa => 'Biya ta M-Pesa';

  @override
  String get amountToPay => 'Adadin da za a biya';

  @override
  String outstandingAmount(String amount) {
    return 'Bashin da ya rage: $amount';
  }

  @override
  String get wholeKesAmount => 'Cikakken adadin KES';

  @override
  String get partialPaymentHint => 'Za ka iya biyan wani ɓangare';

  @override
  String invoiceLabel(String number) {
    return 'Daftar kuɗi: $number';
  }

  @override
  String get mpesaPhoneNumber => 'Lambar wayar M-Pesa';

  @override
  String get kenyaPhoneFormat => 'Tsari: 254XXXXXXXXX (Kenya)';

  @override
  String get invalidKenyaPhone =>
      'Shigar da ingantacciyar lambar Kenya (254XXXXXXXXX)';

  @override
  String get sendingToPhone => 'Ana aikawa zuwa wayarka...';

  @override
  String payAmountViaMpesa(String amount) {
    return 'Biya $amount ta M-Pesa';
  }

  @override
  String get mpesaPromptInstruction =>
      'Za ka karɓi buƙatar M-Pesa a wayarka. Shigar da PIN don kammala biyan kuɗi.';

  @override
  String get processingPayment => 'Ana sarrafa biyan kuɗi';

  @override
  String get paymentPending => 'Biyan kuɗi na jiran tabbatarwa';

  @override
  String get paymentPendingHeadline => 'Biyan kuɗi na jiran tabbatarwa';

  @override
  String get checkYourPhone => 'Duba wayarka';

  @override
  String get mpesaUnknownPending =>
      'Ba mu iya tabbatar da sakamakon M-Pesa na ƙarshe ba. Biyan kuɗinka yana nan a jira kuma za a iya sake dubawa.';

  @override
  String get mpesaPromptPendingInstruction =>
      'An aika buƙatar M-Pesa zuwa wayarka.\nShigar da PIN na M-Pesa don kammala biyan kuɗi.';

  @override
  String get pendingNotFailure =>
      'Tabbatarwa na nan a jira — wannan ba gazawa ba ce.';

  @override
  String get waitingForConfirmation => 'Ana jiran tabbatarwa...';

  @override
  String get checkStatus => 'Duba matsayi';

  @override
  String get paymentSuccessful => 'Biyan kuɗi ya yi nasara';

  @override
  String get paymentFailed => 'Biyan kuɗi ya gaza';

  @override
  String get paymentReceived => 'An karɓi biyan kuɗi!';

  @override
  String get confirmationPending => 'Ana jiran tabbatarwa';

  @override
  String receivedAmount(String amount) {
    return 'An karɓa: $amount';
  }

  @override
  String balanceRemaining(String amount) {
    return 'Ragowar bashi: $amount';
  }

  @override
  String get paidInFull => 'An biya gaba ɗaya';

  @override
  String receiptLabel(String number) {
    return 'Rasit: $number';
  }

  @override
  String get mpesaReceiptPending =>
      'M-Pesa bai bayar da bayanan rasit na ƙarshe ba tukuna. Sake dubawa idan kana da haɗi.';

  @override
  String get paymentCouldNotComplete =>
      'Ba a iya kammala biyan kuɗin ba. Sake gwadawa.';

  @override
  String get paymentTryAgain => 'Sake gwadawa';

  @override
  String get backToHome => 'Koma gida';

  @override
  String maximumCharacters(int count) {
    return 'Haruffa $count kacal';
  }

  @override
  String get invoiceUnavailable => 'Ba a samun wannan daftarin don biyan kuɗi.';

  @override
  String get mpesaKesOnly => 'M-Pesa yana aiki ne da daftarin KES kawai.';

  @override
  String get belowWholeShilling =>
      'Ragowar kuɗin ya yi ƙasa da mafi ƙarancin shilling ɗaya.';

  @override
  String get wholeKesOnly => 'M-Pesa yana karɓar cikakken adadin KES kawai.';

  @override
  String get positiveAmount => 'Shigar da adadi mai kyau.';

  @override
  String get amountExceedsBalance => 'Adadin ba zai wuce ragowar bashi ba.';

  @override
  String offlineLastSynced(String age) {
    return 'Babu haɗi — daidaitawa ta ƙarshe $age';
  }

  @override
  String get justNow => 'yanzu-yanzu';

  @override
  String minutesAgo(int count) {
    return 'minti $count da suka wuce';
  }

  @override
  String hoursAgo(int count) {
    return 'awa $count da suka wuce';
  }

  @override
  String get selectClassToMarkAttendance => 'Zaɓi aji don rubuta halarta';

  @override
  String get attendanceAlreadyMarked => 'An riga an rubuta halarta';

  @override
  String daysAgo(int count) {
    return 'kwana $count da suka wuce';
  }

  @override
  String partialResultsNotice(int count) {
    return 'Ana nuna sakamako $count na farko. Wataƙila akwai ƙari.';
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
  String get logoutSyncFirst => 'Daidaita da farko';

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
  String get payerTitle => 'Biyan kuɗinka';

  @override
  String get payerLoading => 'Ana ɗora biyan kuɗinka';

  @override
  String get payerFeeAmount => 'Adadin kuɗin makaranta';

  @override
  String get payerPendingLabel => 'Ana jiran tabbatarwa';

  @override
  String get payerPendingGuidance =>
      'Muna duba wannan biyan kuɗi. Wannan na iya ɗaukar ƙanƙanin mintuna. Kada ka sake biya.';

  @override
  String get payerWaitingLabel => 'Ana jiran mai bayarwa';

  @override
  String get payerWaitingGuidance =>
      'An fara wannan biyan kuɗi kuma yana jiran mai bayarwa. Kada ka sake biya.';

  @override
  String get payerFailedLabel => 'Bai kammala ba';

  @override
  String get payerFailedGuidance =>
      'Mai bayarwa ya ce wannan biyan kuɗi bai kammala ba. Tambayi ofishin makaranta kafin ka sake biya.';

  @override
  String get payerUnknownLabel => 'Ba a samu halin ba';

  @override
  String get payerUnknownGuidance =>
      'Ba za mu iya nuna wannan hali a yanzu ba. Kada ka sake biya; tambayi ofishin makaranta.';

  @override
  String get payerAlternativesTitle => 'Wasu hanyoyin samun taimako';

  @override
  String get payerAlternativeOffice =>
      'Tambayi ofishin makaranta game da wasu hanyoyin biya.';

  @override
  String get payerAlternativeHelp =>
      'Nemi taimako daga wani a ofishin makaranta. Ba sai ka karanta wannan allo ba kafin a taimaka maka.';

  @override
  String get payerCheckAgain => 'Duba sake';

  @override
  String get payerFinish => 'Gama kuma goge wannan allo';

  @override
  String get payerClearedTitle => 'An goge wannan allo';

  @override
  String get payerClearedBody =>
      'Ba a adana wani abu game da biyan kuɗinka a wannan na\'ura ba.';

  @override
  String get payerAmountUnavailable => 'Ba a samu adadin ba';
}
