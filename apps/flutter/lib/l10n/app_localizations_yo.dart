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

/// The translations for Yoruba (`yo`).
class AppLocalizationsYo extends AppLocalizations {
  AppLocalizationsYo([String locale = 'yo']) : super(locale);

  @override
  String get appTitle => 'BrightPath';

  @override
  String get clinic => 'Ilé ìwòsàn';

  @override
  String get schoolClinic => 'Ilé ìwòsàn ilé-ẹ̀kọ́';

  @override
  String get worksOfflineSync =>
      'Ó ń ṣiṣẹ́ láìsí ìsopọ̀ — ó máa mú dójú ìwọ̀n nígbà ìsopọ̀';

  @override
  String get todaysVisits => 'Àwọn ìbẹ̀wò òní';

  @override
  String get viewAll => 'Wo gbogbo rẹ̀';

  @override
  String get noVisitsToday => 'Kò sí ìbẹ̀wò tí a kọ sílẹ̀ lónìí.';

  @override
  String visitsToday(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Ìbẹ̀wò $count lónìí',
      one: 'Ìbẹ̀wò 1 lónìí',
    );
    return '$_temp0';
  }

  @override
  String get goodMorning => 'Ẹ káàárọ̀';

  @override
  String get goodAfternoon => 'Ẹ káàsán';

  @override
  String get goodEvening => 'Ẹ káalẹ́';

  @override
  String get attendance => 'Wíwà';

  @override
  String get grades => 'Àwọn máàkì';

  @override
  String get failedLoadGrades => 'A kò lè gbé àwọn máàkì wọlé';

  @override
  String get noGradesAvailable => 'Kò sí máàkì ní báyìí';

  @override
  String get subjectFallback => 'Kókó ẹ̀kọ́';

  @override
  String get messages => 'Àwọn ìfiranṣẹ';

  @override
  String get timetable => 'Àtòjọ àkókò';

  @override
  String get settings => 'Àwọn ètò';

  @override
  String get offline => 'Kò sí lórí ayélujára';

  @override
  String get syncPending => 'Ń múṣiṣẹpọ̀...';

  @override
  String get savedOffline => 'Ti fipamọ́ láìsí ìkànnì';

  @override
  String changesNeedReview(int count) {
    return 'Àwọn àyípadà $count nílò àyẹ̀wò — ẹ̀dà tuntun wà lórí olupin';
  }

  @override
  String get offlineChangesSync =>
      'Kò sí ìsopọ̀ — àwọn àyípadà yóò mú dójú ìwọ̀n nígbà ìsopọ̀';

  @override
  String changesSyncing(int count) {
    return 'Ń mú àwọn àyípadà $count dójú ìwọ̀n...';
  }

  @override
  String syncFailures(int count) {
    return 'Ìkùnà ìmúdójúìwọ̀n $count';
  }

  @override
  String get allSynced => 'Gbogbo rẹ̀ ti mú dójú ìwọ̀n';

  @override
  String get retry => 'Gbìyànjú lẹ́ẹ̀kan síi';

  @override
  String get cancel => 'Fagilé';

  @override
  String get save => 'Fipamọ́';

  @override
  String get search => 'Wá';

  @override
  String get noData => 'Kò sí dátà';

  @override
  String get dashboard => 'Pátákó ìdarí';

  @override
  String get students => 'Àwọn akẹ́kọ̀ọ́';

  @override
  String get teachers => 'Àwọn olùkọ́';

  @override
  String get parents => 'Àwọn òbí';

  @override
  String get classes => 'Àwọn kíláàsì';

  @override
  String get subjects => 'Àwọn ẹ̀kọ́';

  @override
  String get fees => 'Owó ilé-ẹ̀kọ́';

  @override
  String studentFees(String name) {
    return '$name — Owó ilé-ẹ̀kọ́';
  }

  @override
  String get failedLoadFees => 'A kò lè gbé owó ilé-ẹ̀kọ́ wọlé';

  @override
  String get noOutstandingFees => 'Kò sí owó ilé-ẹ̀kọ́ tó kù';

  @override
  String get totalOutstanding => 'Àpapọ̀ owó tó kù';

  @override
  String get balanceDue => 'Owó tó kù';

  @override
  String get invoicePending => 'Ń DÚRÓ';

  @override
  String get invoicePartial => 'APÁ KAN';

  @override
  String get invoiceOverdue => 'TI PẸ́';

  @override
  String get invoicePaid => 'TI SAN';

  @override
  String get reports => 'Àwọn ìròyìn';

  @override
  String get notifications => 'Àwọn ìfitónilétí';

  @override
  String get profile => 'Prófáìlì';

  @override
  String get logout => 'Jáde';

  @override
  String get login => 'Wọlé';

  @override
  String get email => 'Ímeèlì';

  @override
  String get password => 'Ọ̀rọ̀ aṣínà';

  @override
  String get forgotPassword => 'Ṣé o gbàgbé ọ̀rọ̀ aṣínà?';

  @override
  String get welcome => 'Káàbọ̀';

  @override
  String get loading => 'Ń gbé wọlé...';

  @override
  String get error => 'Àṣìṣe';

  @override
  String get tryAgain => 'Gbìyànjú lẹ́ẹ̀kan síi';

  @override
  String get delete => 'Paarẹ́';

  @override
  String get edit => 'Ṣàtúnṣe';

  @override
  String get add => 'Ṣàfikún';

  @override
  String get confirm => 'Jẹ́risi';

  @override
  String get close => 'Pa';

  @override
  String get yes => 'Bẹ́ẹ̀ni';

  @override
  String get no => 'Rárá';

  @override
  String get savedOfflineWillSync =>
      'Ti fipamọ́ láìsí ìkànnì — yóò ṣiṣẹ́pọ̀ nígbà tí ìkànnì bá wà';

  @override
  String get saving => 'Ń fipamọ́...';

  @override
  String get failedLoadClasses => 'Kò ṣeé gbé àwọn kíláàsì wọlé';

  @override
  String get failedLoadStudents => 'Kò ṣeé gbé àwọn akẹ́kọ̀ọ́ wọlé';

  @override
  String get checkConnectionTryAgain => 'Ṣàyẹ̀wò ìsopọ̀ rẹ kí o tún gbìyànjú.';

  @override
  String todayDate(String date) {
    return 'Òní — $date';
  }

  @override
  String capacityCount(int count) {
    return 'agbára $count';
  }

  @override
  String get done => 'Ti parí';

  @override
  String get allPresent => 'Gbogbo wọn wà';

  @override
  String get present => 'Wà';

  @override
  String get absent => 'Kò sí';

  @override
  String get late => 'Pẹ́';

  @override
  String get excused => 'A dárí jì';

  @override
  String attendanceCountSummary(int presentCount, int absentCount) {
    return '$presentCount wà · $absentCount kò sí';
  }

  @override
  String get saveAttendance => 'Fipamọ́ wíwà';

  @override
  String get searchStudents => 'Wá àwọn akẹ́kọ̀ọ́...';

  @override
  String attendanceSavedSummary(int presentCount, int absentCount) {
    return 'Wíwà ti fipamọ́ — $presentCount wà, $absentCount kò sí';
  }

  @override
  String get undo => 'Dá padà';

  @override
  String get failedSaveAttendance =>
      'Kò ṣeé fipamọ́ wíwà. Ṣàyẹ̀wò ìsopọ̀ rẹ kí o tún gbìyànjú.';

  @override
  String get enterGrades => 'Tẹ àwọn máàkì sílẹ̀';

  @override
  String enterGradesForClass(String className) {
    return 'Tẹ àwọn máàkì sílẹ̀ — $className';
  }

  @override
  String get gradesSavedOffline =>
      'Àwọn máàkì ti fipamọ́ láìsí ìkànnì — wọn yóò ṣiṣẹ́pọ̀ nígbà tí ìkànnì bá wà';

  @override
  String gradesSavedCount(int count) {
    return 'Àwọn máàkì ti fipamọ́ fún akẹ́kọ̀ọ́ $count';
  }

  @override
  String get failedSaveGrades => 'Kò ṣeé fipamọ́ àwọn máàkì';

  @override
  String get selectClassAssessment => 'Yan kíláàsì àti ìdánwò láti bẹ̀rẹ̀';

  @override
  String get selectAssessment => 'Yan ìdánwò';

  @override
  String get selectAssessmentLabel => 'Yan ìdánwò';

  @override
  String get noStudentsEnrolled => 'Kò sí akẹ́kọ̀ọ́ tí a forúkọsílẹ̀';

  @override
  String get selectClass => 'Yan kíláàsì';

  @override
  String get noAssessmentsForClass => 'Kò sí ìdánwò fún kíláàsì yìí';

  @override
  String assessmentOption(String name, String subject, int maxMarks) {
    return '$name ($subjectó pọ̀jù: $maxMarks)';
  }

  @override
  String studentsGraded(int filledCount, int totalCount) {
    return 'Akẹ́kọ̀ọ́ $filledCount nínú $totalCount ni a ti fún ní máàkì';
  }

  @override
  String get saveGrades => 'Fipamọ́ àwọn máàkì';

  @override
  String get addRemarks => 'Ṣàfikún àlàyé';

  @override
  String get gradeNotEntered => 'Kò tíì wọlé';

  @override
  String get optionalRemarks => 'Àlàyé àṣàyàn...';

  @override
  String get mondayShort => 'Ajé';

  @override
  String get tuesdayShort => 'Ìsẹ́g';

  @override
  String get wednesdayShort => 'Ọjọ́r';

  @override
  String get thursdayShort => 'Ọjọ́b';

  @override
  String get fridayShort => 'Ẹtì';

  @override
  String get saturdayShort => 'Àbám';

  @override
  String get sundayShort => 'Àìkú';

  @override
  String get failedLoadTimetable => 'Kò ṣeé gbé àtòjọ àkókò wọlé';

  @override
  String get noClassesScheduled => 'Kò sí kíláàsì tí a ṣètò';

  @override
  String get classFallback => 'Kíláàsì';

  @override
  String get logClinicVisit => 'Ṣàkọsílẹ̀ ìbẹ̀wò ilé ìwòsàn';

  @override
  String get studentRequired => 'Akẹ́kọ̀ọ́ *';

  @override
  String get searchStudentHint => 'Wá pẹ̀lú orúkọ tàbí nọ́ńbà ìforúkọsílẹ̀';

  @override
  String get selectStudentFromList => 'Wá kí o yan akẹ́kọ̀ọ́ láti inú àtòjọ';

  @override
  String get complaintRequiredLabel => 'Ẹ̀sùn àìsàn *';

  @override
  String get complaintRequired => 'Ẹ̀sùn àìsàn jẹ́ dandan';

  @override
  String get diagnosis => 'Ìdánimọ̀ àìsàn';

  @override
  String get treatment => 'Ìtọ́jú';

  @override
  String get temperatureCelsius => 'Ìwọ̀n ooru (°C)';

  @override
  String get enterNumberCelsius => 'Tẹ nọ́ńbà sílẹ̀ (°C)';

  @override
  String get temperatureRange => 'Ìwọ̀n ooru gbọ́dọ̀ wà láàárín 25 àti 45 °C';

  @override
  String get status => 'Ipò';

  @override
  String get returnToClass => 'Padà sí kíláàsì';

  @override
  String get saveVisit => 'Fipamọ́ ìbẹ̀wò';

  @override
  String get underObservation => 'Lábẹ́ àkíyèsí';

  @override
  String get discharged => 'Ti gba àṣẹ láti lọ';

  @override
  String get admitted => 'Ti gba wọlé';

  @override
  String get referred => 'Ti tọ́ka sí ibòmíràn';

  @override
  String get clinicVisitSaved => 'Ìbẹ̀wò ilé ìwòsàn ti fipamọ́';

  @override
  String get clinicVisits => 'Àwọn ìbẹ̀wò ilé ìwòsàn';

  @override
  String get logVisit => 'Kọ ìbẹ̀wò sílẹ̀';

  @override
  String get clinicVisit => 'Ìbẹ̀wò ilé ìwòsàn';

  @override
  String get noClinicVisits => 'Kò sí ìbẹ̀wò ilé ìwòsàn síbẹ̀';

  @override
  String get logVisitHint =>
      'Fọwọ́ kan \"Kọ ìbẹ̀wò sílẹ̀\" láti kọ ìbẹ̀wò akẹ́kọ̀ọ́.';

  @override
  String get syncFailed => 'Ìmúdójúìwọ̀n kùnà';

  @override
  String get needsReview => 'Ó nílò àyẹ̀wò';

  @override
  String get pendingSync => 'Ń dúró de ìmúdójúìwọ̀n';

  @override
  String get couldNotSaveClinicVisit =>
      'Kò ṣeé fipamọ́ ìbẹ̀wò ilé ìwòsàn. Ṣàyẹ̀wò àlàyé kí o tún gbìyànjú.';

  @override
  String get closeAttachment => 'Pa';

  @override
  String get attachImage => 'So àwòrán mọ́';

  @override
  String get typeMessage => 'Kọ ìfiranṣẹ...';

  @override
  String get sendPhoto => 'Fi fọ́tò ránṣẹ́';

  @override
  String get choosePhoto =>
      'Fọwọ́ kan àpótí láti yan láti kámẹ́rà tàbí ibi àwòrán.';

  @override
  String get noConversations => 'Kò sí ìjíròrò síbẹ̀';

  @override
  String get startConversationHint => 'Bẹ̀rẹ̀ ìjíròrò tuntun pẹ̀lú bọ́tìnì kọ';

  @override
  String get failedLoadConversations => 'Kò ṣeé gbé àwọn ìjíròrò wọlé';

  @override
  String get couldNotLoadMessages =>
      'Kò ṣeé gbé àwọn ìfiranṣẹ wọlé. Ṣàyẹ̀wò ìsopọ̀ rẹ.';

  @override
  String get noMessages => 'Kò sí ìfiranṣẹ síbẹ̀.\nFi ìfiranṣẹ àkọ́kọ́ ránṣẹ́!';

  @override
  String get couldNotSendMessage =>
      'Kò ṣeé fi ìfiranṣẹ ránṣẹ́. Pa àkọsílẹ̀ rẹ mọ́ kí o tún gbìyànjú.';

  @override
  String get conversation => 'Ìjíròrò';

  @override
  String get newConversation => 'Ìjíròrò tuntun';

  @override
  String get selectConversation => 'Yan ìjíròrò';

  @override
  String get conversationSavedOffline =>
      'A ti fi ìjíròrò pamọ́ láìsí ìsopọ̀ — yóò bẹ̀rẹ̀ nígbà tí ìsopọ̀ bá padà';

  @override
  String get couldNotStartConversation => 'A kò lè bẹ̀rẹ̀ ìjíròrò';

  @override
  String get searchPeople => 'Wá àwọn ènìyàn';

  @override
  String get failedLoadPeople => 'A kò lè gbé àwọn ènìyàn wọlé';

  @override
  String get noOneAvailable => 'Kò sí ẹni tó wà fún ìfiránṣẹ́';

  @override
  String get noMatches => 'Kò sí àbájáde';

  @override
  String get payViaMpesa => 'Sanwó nípasẹ̀ M-Pesa';

  @override
  String get amountToPay => 'Iye owó láti san';

  @override
  String outstandingAmount(String amount) {
    return 'Owó tó kù: $amount';
  }

  @override
  String get wholeKesAmount => 'Iye KES odidi';

  @override
  String get partialPaymentHint => 'O lè san apá kan';

  @override
  String invoiceLabel(String number) {
    return 'Ìwé owó: $number';
  }

  @override
  String get mpesaPhoneNumber => 'Nọ́ńbà fóònù M-Pesa';

  @override
  String get kenyaPhoneFormat => 'Ìrísí: 254XXXXXXXXX (Kenya)';

  @override
  String get invalidKenyaPhone => 'Tẹ nọ́ńbà Kenya tó tọ́ sílẹ̀ (254XXXXXXXXX)';

  @override
  String get sendingToPhone => 'Ń fi ránṣẹ́ sí fóònù rẹ...';

  @override
  String payAmountViaMpesa(String amount) {
    return 'San $amount nípasẹ̀ M-Pesa';
  }

  @override
  String get mpesaPromptInstruction =>
      'Ìbéèrè M-Pesa yóò dé fóònù rẹ. Tẹ PIN rẹ láti parí ìsanwó.';

  @override
  String get processingPayment => 'Ń ṣiṣẹ́ lórí ìsanwó';

  @override
  String get paymentPending => 'Ìsanwó ń dúró';

  @override
  String get paymentPendingHeadline => 'Ìsanwó ń dúró';

  @override
  String get checkYourPhone => 'Ṣàyẹ̀wò fóònù rẹ';

  @override
  String get mpesaUnknownPending =>
      'A kò lè jẹ́risi àbájáde M-Pesa ìkẹyìn. Ìsanwó rẹ ṣì ń dúró, a sì lè tún ṣàyẹ̀wò rẹ.';

  @override
  String get mpesaPromptPendingInstruction =>
      'A ti fi ìbéèrè M-Pesa ránṣẹ́ sí fóònù rẹ.\nTẹ PIN M-Pesa rẹ láti parí ìsanwó.';

  @override
  String get pendingNotFailure => 'Ìjẹ́risi ṣì ń dúró — èyí kì í ṣe ìkùnà.';

  @override
  String get waitingForConfirmation => 'Ń dúró de ìjẹ́risi...';

  @override
  String get checkStatus => 'Ṣàyẹ̀wò ipò';

  @override
  String get paymentSuccessful => 'Ìsanwó ti ṣàṣeyọrí';

  @override
  String get paymentFailed => 'Ìsanwó kùnà';

  @override
  String get paymentReceived => 'A ti gba ìsanwó!';

  @override
  String get confirmationPending => 'Ìjẹ́risi ń dúró';

  @override
  String receivedAmount(String amount) {
    return 'Ti gba: $amount';
  }

  @override
  String balanceRemaining(String amount) {
    return 'Owó tó kù: $amount';
  }

  @override
  String get paidInFull => 'Ti san tán';

  @override
  String receiptLabel(String number) {
    return 'Rísìtì: $number';
  }

  @override
  String get mpesaReceiptPending =>
      'M-Pesa kò tíì pèsè àlàyé rísìtì ìkẹyìn. Tún ṣàyẹ̀wò nígbà tí ìsopọ̀ bá wà.';

  @override
  String get paymentCouldNotComplete =>
      'A kò lè parí ìsanwó. Jọ̀wọ́ tún gbìyànjú.';

  @override
  String get paymentTryAgain => 'Tún gbìyànjú';

  @override
  String get backToHome => 'Padà sí ilé';

  @override
  String maximumCharacters(int count) {
    return 'Ó pọ̀jù $count àmì-lẹ́tà';
  }

  @override
  String get invoiceUnavailable => 'A kò lè san fáìlì owó yìí.';

  @override
  String get mpesaKesOnly => 'M-Pesa wà fún fáìlì owó KES nìkan.';

  @override
  String get belowWholeShilling => 'Owó tó kù kéré ju shílè kan lọ.';

  @override
  String get wholeKesOnly => 'M-Pesa gba odidi iye KES nìkan.';

  @override
  String get positiveAmount => 'Tẹ iye tó ju odo lọ.';

  @override
  String get amountExceedsBalance => 'Iye náà kò lè ju owó tó kù lọ.';

  @override
  String offlineLastSynced(String age) {
    return 'Kò sí ìsopọ̀ — ìmúdójúìwọ̀n tó kẹ́yìn $age';
  }

  @override
  String get justNow => 'ní báyìí';

  @override
  String minutesAgo(int count) {
    return 'ìṣẹ́jú $count sẹ́yìn';
  }

  @override
  String hoursAgo(int count) {
    return 'wákàtí $count sẹ́yìn';
  }

  @override
  String get selectClassToMarkAttendance => 'Yan kíláàsì láti kọ wíwà';

  @override
  String get attendanceAlreadyMarked => 'A ti kọ wíwà sílẹ̀';

  @override
  String daysAgo(int count) {
    return 'ọjọ́ $count sẹ́yìn';
  }

  @override
  String partialResultsNotice(int count) {
    return 'Àwọn èsì $count àkọ́kọ́ ni a ń fihàn. Ó lè jẹ́ pé àwọn míì wà.';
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
  String get logoutSyncFirst => 'Ṣiṣẹpọ̀ akọ́kọ́';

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
  String get payerTitle => 'Ìsanwó rẹ';

  @override
  String get payerLoading => 'Ń gbé ìsanwó rẹ wọlé';

  @override
  String get payerFeeAmount => 'Iye owó ilé-ìwé';

  @override
  String get payerPendingLabel => 'A ń dúró de ìfọwọ́sí';

  @override
  String get payerPendingGuidance =>
      'A ń ṣàyẹ̀wò ìsanwó yìí. Èyí lè gba ìṣẹ́jú díẹ̀. Má ṣe sanwó lẹ́ẹ̀kan sí i.';

  @override
  String get payerWaitingLabel => 'Ń dúró de olùpèsè';

  @override
  String get payerWaitingGuidance =>
      'A ti bẹ̀rẹ̀ ìsanwó yìí, ó sì ń dúró de olùpèsè. Má ṣe sanwó lẹ́ẹ̀kan sí i.';

  @override
  String get payerFailedLabel => 'Kò parí';

  @override
  String get payerFailedGuidance =>
      'Olùpèsè sọ pé ìsanwó yìí kò parí. Béèrè ní ọ́fíìsì ilé-ìwé kí o tó tún sanwó.';

  @override
  String get payerUnknownLabel => 'Ipò kò sí';

  @override
  String get payerUnknownGuidance =>
      'A kò lè fi ipò yìí hàn báyìí. Má ṣe sanwó lẹ́ẹ̀kan sí i; béèrè ní ọ́fíìsì ilé-ìwé.';

  @override
  String get payerAlternativesTitle => 'Àwọn ọ̀nà míì láti rí ìrànlọ́wọ́';

  @override
  String get payerAlternativeOffice =>
      'Béèrè ní ọ́fíìsì ilé-ìwé nípa àwọn ọ̀nà míì láti sanwó.';

  @override
  String get payerAlternativeHelp =>
      'Béèrè ìrànlọ́wọ́ lọ́wọ́ ẹni kan ní ọ́fíìsì ilé-ìwé. O kò nílò láti kà àwòrán yìí kí o tó rí ìrànlọ́wọ́.';

  @override
  String get payerCheckAgain => 'Ṣàyẹ̀wò lẹ́ẹ̀kan sí i';

  @override
  String get payerFinish => 'Parí kí o sì pa àwòrán yìí rẹ́';

  @override
  String get payerClearedTitle => 'A ti pa àwòrán yìí rẹ́';

  @override
  String get payerClearedBody =>
      'A kò fi nǹkan kan nípa ìsanwó rẹ pamọ́ sórí ẹ̀rọ yìí.';

  @override
  String get payerAmountUnavailable => 'Iye owó kò sí';
}
