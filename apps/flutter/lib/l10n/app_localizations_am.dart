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

/// The translations for Amharic (`am`).
class AppLocalizationsAm extends AppLocalizations {
  AppLocalizationsAm([String locale = 'am']) : super(locale);

  @override
  String get appTitle => 'BrightPath';

  @override
  String get clinic => 'ክሊኒክ';

  @override
  String get schoolClinic => 'የትምህርት ቤት ክሊኒክ';

  @override
  String get worksOfflineSync => 'ከመስመር ውጭ ይሰራል — ሲገናኝ ይመሳሰላል';

  @override
  String get todaysVisits => 'የዛሬ ጉብኝቶች';

  @override
  String get viewAll => 'ሁሉንም ይመልከቱ';

  @override
  String get noVisitsToday => 'ዛሬ ምንም ጉብኝት አልተመዘገበም።';

  @override
  String visitsToday(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'ዛሬ $count ጉብኝቶች',
      one: 'ዛሬ 1 ጉብኝት',
    );
    return '$_temp0';
  }

  @override
  String get goodMorning => 'እንደምን አደሩ';

  @override
  String get goodAfternoon => 'እንደምን ዋሉ';

  @override
  String get goodEvening => 'እንደምን አመሹ';

  @override
  String get attendance => 'መገኘት';

  @override
  String get grades => 'ውጤቶች';

  @override
  String get failedLoadGrades => 'ውጤቶችን መጫን አልተቻለም';

  @override
  String get noGradesAvailable => 'እስካሁን ምንም ውጤት የለም';

  @override
  String get subjectFallback => 'ትምህርት';

  @override
  String get messages => 'መልዕክቶች';

  @override
  String get timetable => 'የጊዜ ሰሌዳ';

  @override
  String get settings => 'ቅንብሮች';

  @override
  String get offline => 'ከመስመር ውጭ';

  @override
  String get syncPending => 'በማመሳሰል ላይ...';

  @override
  String get savedOffline => 'ከመስመር ውጭ ተቀምጧል';

  @override
  String changesNeedReview(int count) {
    return '$count ለውጦች ግምገማ ይፈልጋሉ — አዲስ የአገልጋይ ስሪት አለ';
  }

  @override
  String get offlineChangesSync => 'ከመስመር ውጭ — ሲገናኝ ለውጦች ይመሳሰላሉ';

  @override
  String changesSyncing(int count) {
    return '$count ለውጦችን በማመሳሰል ላይ...';
  }

  @override
  String syncFailures(int count) {
    return '$count የማመሳሰል ውድቀቶች';
  }

  @override
  String get allSynced => 'ሁሉም ተመሳስሏል';

  @override
  String get retry => 'እንደገና ሞክር';

  @override
  String get cancel => 'ሰርዝ';

  @override
  String get save => 'አስቀምጥ';

  @override
  String get search => 'ፈልግ';

  @override
  String get noData => 'ምንም ውሂብ የለም';

  @override
  String get dashboard => 'ዳሽቦርድ';

  @override
  String get students => 'ተማሪዎች';

  @override
  String get teachers => 'መምህራን';

  @override
  String get parents => 'ወላጆች';

  @override
  String get classes => 'ክፍሎች';

  @override
  String get subjects => 'ትምህርቶች';

  @override
  String get fees => 'ክፍያዎች';

  @override
  String studentFees(String name) {
    return '$name — ክፍያዎች';
  }

  @override
  String get failedLoadFees => 'ክፍያዎችን መጫን አልተቻለም';

  @override
  String get noOutstandingFees => 'ምንም ያልተከፈለ ክፍያ የለም';

  @override
  String get totalOutstanding => 'ጠቅላላ ቀሪ';

  @override
  String get balanceDue => 'የሚከፈል ቀሪ';

  @override
  String get invoicePending => 'በመጠባበቅ ላይ';

  @override
  String get invoicePartial => 'በከፊል ተከፍሏል';

  @override
  String get invoiceOverdue => 'ጊዜው ያለፈ';

  @override
  String get invoicePaid => 'ተከፍሏል';

  @override
  String get reports => 'ሪፖርቶች';

  @override
  String get notifications => 'ማሳወቂያዎች';

  @override
  String get profile => 'መገለጫ';

  @override
  String get logout => 'ውጣ';

  @override
  String get login => 'ግባ';

  @override
  String get email => 'ኢሜይል';

  @override
  String get password => 'የይለፍ ቃል';

  @override
  String get forgotPassword => 'የይለፍ ቃል ረሱ?';

  @override
  String get welcome => 'እንኳን ደህና መጡ';

  @override
  String get loading => 'በመጫን ላይ...';

  @override
  String get error => 'ስህተት';

  @override
  String get tryAgain => 'እንደገና ሞክር';

  @override
  String get delete => 'ሰርዝ';

  @override
  String get edit => 'አርትዕ';

  @override
  String get add => 'ጨምር';

  @override
  String get confirm => 'አረጋግጥ';

  @override
  String get close => 'ዝጋ';

  @override
  String get yes => 'አዎ';

  @override
  String get no => 'አይ';

  @override
  String get savedOfflineWillSync => 'ከመስመር ውጭ ተቀምጧል — ሲገናኝ ይመሳሰላል';

  @override
  String get saving => 'በማስቀመጥ ላይ...';

  @override
  String get failedLoadClasses => 'ክፍሎችን መጫን አልተቻለም';

  @override
  String get failedLoadStudents => 'ተማሪዎችን መጫን አልተቻለም';

  @override
  String get checkConnectionTryAgain => 'ግንኙነትዎን ይፈትሹና እንደገና ይሞክሩ።';

  @override
  String todayDate(String date) {
    return 'ዛሬ — $date';
  }

  @override
  String capacityCount(int count) {
    return 'አቅም $count';
  }

  @override
  String get done => 'ተጠናቋል';

  @override
  String get allPresent => 'ሁሉም ተገኝተዋል';

  @override
  String get present => 'ተገኝቷል';

  @override
  String get absent => 'ቀርቷል';

  @override
  String get late => 'ዘግይቷል';

  @override
  String get excused => 'በምክንያት የቀረ';

  @override
  String attendanceCountSummary(int presentCount, int absentCount) {
    return '$presentCount ተገኝተዋል · $absentCount ቀርተዋል';
  }

  @override
  String get saveAttendance => 'መገኘትን አስቀምጥ';

  @override
  String get searchStudents => 'ተማሪዎችን ፈልግ...';

  @override
  String attendanceSavedSummary(int presentCount, int absentCount) {
    return 'መገኘት ተቀምጧል — $presentCount ተገኝተዋል፣ $absentCount ቀርተዋል';
  }

  @override
  String get undo => 'መልስ';

  @override
  String get failedSaveAttendance =>
      'መገኘትን ማስቀመጥ አልተቻለም። ግንኙነትዎን ፈትሸው እንደገና ይሞክሩ።';

  @override
  String get enterGrades => 'ውጤቶችን ያስገቡ';

  @override
  String enterGradesForClass(String className) {
    return 'ውጤቶችን ያስገቡ — $className';
  }

  @override
  String get gradesSavedOffline => 'ውጤቶች ከመስመር ውጭ ተቀምጠዋል — ሲገናኝ ይመሳሰላሉ';

  @override
  String gradesSavedCount(int count) {
    return 'የ$count ተማሪዎች ውጤት ተቀምጧል';
  }

  @override
  String get failedSaveGrades => 'ውጤቶችን ማስቀመጥ አልተቻለም';

  @override
  String get selectClassAssessment => 'ለመጀመር ክፍልና ግምገማ ይምረጡ';

  @override
  String get selectAssessment => 'ግምገማ ይምረጡ';

  @override
  String get selectAssessmentLabel => 'ግምገማ ይምረጡ';

  @override
  String get noStudentsEnrolled => 'ምንም ተማሪ አልተመዘገበም';

  @override
  String get selectClass => 'ክፍል ይምረጡ';

  @override
  String get noAssessmentsForClass => 'ለዚህ ክፍል ግምገማ አልተገኘም';

  @override
  String assessmentOption(String name, String subject, int maxMarks) {
    return '$name ($subjectከፍተኛ: $maxMarks)';
  }

  @override
  String studentsGraded(int filledCount, int totalCount) {
    return 'ከ$totalCount ተማሪዎች $filledCount ውጤት ተሰጥቷቸዋል';
  }

  @override
  String get saveGrades => 'ውጤቶችን አስቀምጥ';

  @override
  String get addRemarks => 'አስተያየት ጨምር';

  @override
  String get gradeNotEntered => 'አልገባም';

  @override
  String get optionalRemarks => 'አማራጭ አስተያየት...';

  @override
  String get mondayShort => 'ሰኞ';

  @override
  String get tuesdayShort => 'ማክ';

  @override
  String get wednesdayShort => 'ረቡ';

  @override
  String get thursdayShort => 'ሐሙ';

  @override
  String get fridayShort => 'ዓር';

  @override
  String get saturdayShort => 'ቅዳ';

  @override
  String get sundayShort => 'እሑ';

  @override
  String get failedLoadTimetable => 'የጊዜ ሰሌዳውን መጫን አልተቻለም';

  @override
  String get noClassesScheduled => 'ምንም ክፍል አልተያዘም';

  @override
  String get classFallback => 'ክፍል';

  @override
  String get logClinicVisit => 'የክሊኒክ ጉብኝት መዝግብ';

  @override
  String get studentRequired => 'ተማሪ *';

  @override
  String get searchStudentHint => 'በስም ወይም በመግቢያ ቁጥር ፈልግ';

  @override
  String get selectStudentFromList => 'ተማሪ ፈልገው ከዝርዝሩ ይምረጡ';

  @override
  String get complaintRequiredLabel => 'ቅሬታ *';

  @override
  String get complaintRequired => 'ቅሬታ ያስፈልጋል';

  @override
  String get diagnosis => 'ምርመራ';

  @override
  String get treatment => 'ሕክምና';

  @override
  String get temperatureCelsius => 'የሙቀት መጠን (°C)';

  @override
  String get enterNumberCelsius => 'ቁጥር ያስገቡ (°C)';

  @override
  String get temperatureRange => 'የሙቀት መጠኑ ከ25 እስከ 45 °C መሆን አለበት';

  @override
  String get status => 'ሁኔታ';

  @override
  String get returnToClass => 'ወደ ክፍል መመለስ';

  @override
  String get saveVisit => 'ጉብኝትን አስቀምጥ';

  @override
  String get underObservation => 'በክትትል ላይ';

  @override
  String get discharged => 'ተሰናብቷል';

  @override
  String get admitted => 'ገብቷል';

  @override
  String get referred => 'ተልኳል';

  @override
  String get clinicVisitSaved => 'የክሊኒክ ጉብኝት ተቀምጧል';

  @override
  String get clinicVisits => 'የክሊኒክ ጉብኝቶች';

  @override
  String get logVisit => 'ጉብኝት ይመዝግቡ';

  @override
  String get clinicVisit => 'የክሊኒክ ጉብኝት';

  @override
  String get noClinicVisits => 'እስካሁን የክሊኒክ ጉብኝት የለም';

  @override
  String get logVisitHint => 'የተማሪ ጉብኝትን ለመመዝገብ «ጉብኝት ይመዝግቡ»ን ይንኩ።';

  @override
  String get syncFailed => 'ማመሳሰል አልተሳካም';

  @override
  String get needsReview => 'ግምገማ ያስፈልገዋል';

  @override
  String get pendingSync => 'ማመሳሰልን በመጠበቅ ላይ';

  @override
  String get couldNotSaveClinicVisit =>
      'የክሊኒክ ጉብኝቱን ማስቀመጥ አልተቻለም። ዝርዝሩን ፈትሸው እንደገና ይሞክሩ።';

  @override
  String get closeAttachment => 'ዝጋ';

  @override
  String get attachImage => 'ምስል አያይዝ';

  @override
  String get typeMessage => 'መልዕክት ይጻፉ...';

  @override
  String get sendPhoto => 'ፎቶ ላክ';

  @override
  String get choosePhoto => 'ከካሜራዎ ወይም ከፎቶ ማከማቻዎ ለመምረጥ ሳጥኑን ይንኩ።';

  @override
  String get noConversations => 'ገና ውይይት የለም';

  @override
  String get startConversationHint => 'በመጻፊያ አዝራሩ አዲስ ውይይት ይጀምሩ';

  @override
  String get failedLoadConversations => 'ውይይቶችን መጫን አልተቻለም';

  @override
  String get couldNotLoadMessages => 'መልዕክቶችን መጫን አልተቻለም። ግንኙነትዎን ይፈትሹ።';

  @override
  String get noMessages => 'ገና መልዕክት የለም።\nየመጀመሪያውን መልዕክት ይላኩ!';

  @override
  String get couldNotSendMessage => 'መልዕክቱን መላክ አልተቻለም። ረቂቁን ይያዙና እንደገና ይሞክሩ።';

  @override
  String get conversation => 'ውይይት';

  @override
  String get newConversation => 'አዲስ ውይይት';

  @override
  String get selectConversation => 'ውይይት ይምረጡ';

  @override
  String get conversationSavedOffline =>
      'ውይይቱ ከመስመር ውጭ ተቀምጧል — ግንኙነት ሲመለስ ይጀምራል';

  @override
  String get couldNotStartConversation => 'ውይይት መጀመር አልተቻለም';

  @override
  String get searchPeople => 'ሰዎችን ይፈልጉ';

  @override
  String get failedLoadPeople => 'ሰዎችን መጫን አልተቻለም';

  @override
  String get noOneAvailable => 'ለመልዕክት የሚገኝ ሰው የለም';

  @override
  String get noMatches => 'ምንም ውጤት የለም';

  @override
  String get payViaMpesa => 'በM-Pesa ይክፈሉ';

  @override
  String get amountToPay => 'የሚከፈል መጠን';

  @override
  String outstandingAmount(String amount) {
    return 'የቀረ: $amount';
  }

  @override
  String get wholeKesAmount => 'ሙሉ የKES መጠን';

  @override
  String get partialPaymentHint => 'ከፊል ክፍያ ማድረግ ይችላሉ';

  @override
  String invoiceLabel(String number) {
    return 'ደረሰኝ: $number';
  }

  @override
  String get mpesaPhoneNumber => 'የM-Pesa ስልክ ቁጥር';

  @override
  String get kenyaPhoneFormat => 'ቅርጸት: 254XXXXXXXXX (ኬንያ)';

  @override
  String get invalidKenyaPhone => 'ትክክለኛ የኬንያ ስልክ ቁጥር ያስገቡ (254XXXXXXXXX)';

  @override
  String get sendingToPhone => 'ወደ ስልክዎ በመላክ ላይ...';

  @override
  String payAmountViaMpesa(String amount) {
    return '$amount በM-Pesa ይክፈሉ';
  }

  @override
  String get mpesaPromptInstruction =>
      'የM-Pesa ጥያቄ በስልክዎ ይደርሳል። ክፍያውን ለማጠናቀቅ PINዎን ያስገቡ።';

  @override
  String get processingPayment => 'ክፍያ በሂደት ላይ';

  @override
  String get paymentPending => 'ክፍያ በመጠባበቅ ላይ';

  @override
  String get paymentPendingHeadline => 'ክፍያ በመጠባበቅ ላይ';

  @override
  String get checkYourPhone => 'ስልክዎን ይፈትሹ';

  @override
  String get mpesaUnknownPending =>
      'የM-Pesa የመጨረሻ ውጤት ማረጋገጥ አልቻልንም። ክፍያዎ አሁንም በመጠባበቅ ላይ ነውና እንደገና ሊፈተሽ ይችላል።';

  @override
  String get mpesaPromptPendingInstruction =>
      'የM-Pesa ጥያቄ ወደ ስልክዎ ተልኳል።\nክፍያውን ለማጠናቀቅ የM-Pesa PINዎን ያስገቡ።';

  @override
  String get pendingNotFailure => 'ማረጋገጫው አሁንም በመጠባበቅ ላይ ነው — ይህ ውድቀት አይደለም።';

  @override
  String get waitingForConfirmation => 'ማረጋገጫ በመጠበቅ ላይ...';

  @override
  String get checkStatus => 'ሁኔታውን ይፈትሹ';

  @override
  String get paymentSuccessful => 'ክፍያው ተሳክቷል';

  @override
  String get paymentFailed => 'ክፍያው አልተሳካም';

  @override
  String get paymentReceived => 'ክፍያው ደርሷል!';

  @override
  String get confirmationPending => 'ማረጋገጫ በመጠባበቅ ላይ';

  @override
  String receivedAmount(String amount) {
    return 'የደረሰ: $amount';
  }

  @override
  String balanceRemaining(String amount) {
    return 'የቀረ ሂሳብ: $amount';
  }

  @override
  String get paidInFull => 'ሙሉ በሙሉ ተከፍሏል';

  @override
  String receiptLabel(String number) {
    return 'ደረሰኝ: $number';
  }

  @override
  String get mpesaReceiptPending =>
      'M-Pesa የመጨረሻውን የደረሰኝ ዝርዝር ገና አልሰጠም። ግንኙነት ሲኖር እንደገና ይፈትሹ።';

  @override
  String get paymentCouldNotComplete => 'ክፍያውን ማጠናቀቅ አልተቻለም። እንደገና ይሞክሩ።';

  @override
  String get paymentTryAgain => 'እንደገና ይሞክሩ';

  @override
  String get backToHome => 'ወደ መነሻ ተመለስ';

  @override
  String maximumCharacters(int count) {
    return 'ከፍተኛው $count ፊደላት';
  }

  @override
  String get invoiceUnavailable => 'ይህ ደረሰኝ ለክፍያ አይገኝም።';

  @override
  String get mpesaKesOnly => 'M-Pesa ለKES ደረሰኞች ብቻ ይገኛል።';

  @override
  String get belowWholeShilling => 'ቀሪው ሂሳብ ከአንድ ሙሉ ሽልንግ በታች ነው።';

  @override
  String get wholeKesOnly => 'M-Pesa ሙሉ የKES መጠን ብቻ ይቀበላል።';

  @override
  String get positiveAmount => 'ከዜሮ በላይ የሆነ መጠን ያስገቡ።';

  @override
  String get amountExceedsBalance => 'መጠኑ ከቀሪው ሂሳብ ሊበልጥ አይችልም።';

  @override
  String offlineLastSynced(String age) {
    return 'ከመስመር ውጭ — መጨረሻ የተመሳሰለው $age';
  }

  @override
  String get justNow => 'አሁን';

  @override
  String minutesAgo(int count) {
    return 'ከ$count ደቂቃ በፊት';
  }

  @override
  String hoursAgo(int count) {
    return 'ከ$count ሰዓት በፊት';
  }

  @override
  String get selectClassToMarkAttendance => 'መገኘትን ለመመዝገብ ክፍል ይምረጡ';

  @override
  String get attendanceAlreadyMarked => 'መገኘት አስቀድሞ ተመዝግቧል';

  @override
  String daysAgo(int count) {
    return 'ከ$count ቀን በፊት';
  }

  @override
  String partialResultsNotice(int count) {
    return 'የመጀመሪያዎቹ $count ውጤቶች እየታዩ ነው። ተጨማሪ ሊኖሩ ይችላሉ።';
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
  String get logoutSyncFirst => 'መጀመሪያ አመሳስል';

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
  String get payerTitle => 'ክፍያዎ';

  @override
  String get payerLoading => 'ክፍያዎ በመጫን ላይ ነው';

  @override
  String get payerFeeAmount => 'የክፍያ መጠን';

  @override
  String get payerPendingLabel => 'ማረጋገጫ በመጠበቅ ላይ';

  @override
  String get payerPendingGuidance =>
      'ይህን ክፍያ እየመረመርን ነው። ይህ ጥቂት ደቂቃዎችን ሊወስድ ይችላል። እንደገና አይክፈሉ።';

  @override
  String get payerWaitingLabel => 'አቅራቢውን በመጠበቅ ላይ';

  @override
  String get payerWaitingGuidance =>
      'ይህ ክፍያ ተጀምሯል፤ አቅራቢውን እየጠበቀ ነው። እንደገና አይክፈሉ።';

  @override
  String get payerFailedLabel => 'አልተጠናቀቀም';

  @override
  String get payerFailedGuidance =>
      'አቅራቢው ይህ ክፍያ እንዳልተጠናቀቀ ዘግቧል። እንደገና ከመክፈልዎ በፊት የትምህርት ቤቱን ቢሮ ይጠይቁ።';

  @override
  String get payerUnknownLabel => 'ሁኔታው አይገኝም';

  @override
  String get payerUnknownGuidance =>
      'ይህን ሁኔታ አሁን ማሳየት አልቻልንም። እንደገና አይክፈሉ፤ የትምህርት ቤቱን ቢሮ ይጠይቁ።';

  @override
  String get payerAlternativesTitle => 'እርዳታ ለማግኘት ሌሎች መንገዶች';

  @override
  String get payerAlternativeOffice => 'ስለ ሌሎች የመክፈያ መንገዶች የትምህርት ቤቱን ቢሮ ይጠይቁ።';

  @override
  String get payerAlternativeHelp =>
      'ከትምህርት ቤቱ ቢሮ ሰው እርዳታ ይጠይቁ። እርዳታ ለማግኘት ይህን ማያ ማንበብ አያስፈልግዎትም።';

  @override
  String get payerCheckAgain => 'እንደገና ይመልከቱ';

  @override
  String get payerFinish => 'ጨርስና ይህን ማያ አጽዳ';

  @override
  String get payerClearedTitle => 'ይህ ማያ ጸድቷል';

  @override
  String get payerClearedBody => 'ስለ ክፍያዎ ምንም ነገር በዚህ መሣሪያ ላይ አይቀመጥም።';

  @override
  String get payerAmountUnavailable => 'መጠኑ አይገኝም';
}
