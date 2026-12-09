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

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'BrightPath';

  @override
  String get clinic => 'العيادة';

  @override
  String get schoolClinic => 'عيادة المدرسة';

  @override
  String get worksOfflineSync => 'يعمل دون اتصال — ويزامن عند توفر الاتصال';

  @override
  String get todaysVisits => 'زيارات اليوم';

  @override
  String get viewAll => 'عرض الكل';

  @override
  String get noVisitsToday => 'لم تُسجل زيارات اليوم بعد.';

  @override
  String visitsToday(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count زيارات اليوم',
      one: 'زيارة واحدة اليوم',
    );
    return '$_temp0';
  }

  @override
  String get goodMorning => 'صباح الخير';

  @override
  String get goodAfternoon => 'مساء الخير';

  @override
  String get goodEvening => 'مساء الخير';

  @override
  String get attendance => 'الحضور';

  @override
  String get grades => 'الدرجات';

  @override
  String get failedLoadGrades => 'تعذر تحميل الدرجات';

  @override
  String get noGradesAvailable => 'لا توجد درجات بعد';

  @override
  String get subjectFallback => 'المادة';

  @override
  String get messages => 'الرسائل';

  @override
  String get timetable => 'الجدول';

  @override
  String get settings => 'الإعدادات';

  @override
  String get offline => 'غير متصل';

  @override
  String get syncPending => 'جارٍ المزامنة...';

  @override
  String get savedOffline => 'حُفظ دون اتصال';

  @override
  String changesNeedReview(int count) {
    return 'تحتاج $count تغييرات إلى مراجعة — توجد نسخة أحدث على الخادم';
  }

  @override
  String get offlineChangesSync =>
      'غير متصل — ستتم مزامنة التغييرات عند توفر الاتصال';

  @override
  String changesSyncing(int count) {
    return 'جارٍ مزامنة $count تغييرات...';
  }

  @override
  String syncFailures(int count) {
    return '$count حالات فشل في المزامنة';
  }

  @override
  String get allSynced => 'تمت مزامنة كل شيء';

  @override
  String get retry => 'إعادة المحاولة';

  @override
  String get cancel => 'إلغاء';

  @override
  String get save => 'حفظ';

  @override
  String get search => 'بحث';

  @override
  String get noData => 'لا توجد بيانات';

  @override
  String get dashboard => 'لوحة المعلومات';

  @override
  String get students => 'الطلاب';

  @override
  String get teachers => 'المعلمون';

  @override
  String get parents => 'أولياء الأمور';

  @override
  String get classes => 'الفصول';

  @override
  String get subjects => 'المواد';

  @override
  String get fees => 'الرسوم';

  @override
  String studentFees(String name) {
    return 'رسوم $name';
  }

  @override
  String get failedLoadFees => 'تعذر تحميل الرسوم';

  @override
  String get noOutstandingFees => 'لا توجد رسوم مستحقة';

  @override
  String get totalOutstanding => 'إجمالي المستحق';

  @override
  String get balanceDue => 'الرصيد المستحق';

  @override
  String get invoicePending => 'قيد الانتظار';

  @override
  String get invoicePartial => 'مدفوع جزئياً';

  @override
  String get invoiceOverdue => 'متأخر';

  @override
  String get invoicePaid => 'مدفوع';

  @override
  String get reports => 'التقارير';

  @override
  String get notifications => 'الإشعارات';

  @override
  String get profile => 'الملف الشخصي';

  @override
  String get logout => 'تسجيل الخروج';

  @override
  String get login => 'تسجيل الدخول';

  @override
  String get email => 'البريد الإلكتروني';

  @override
  String get password => 'كلمة المرور';

  @override
  String get forgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get welcome => 'مرحباً';

  @override
  String get loading => 'جارٍ التحميل...';

  @override
  String get error => 'خطأ';

  @override
  String get tryAgain => 'حاول مرة أخرى';

  @override
  String get delete => 'حذف';

  @override
  String get edit => 'تعديل';

  @override
  String get add => 'إضافة';

  @override
  String get confirm => 'تأكيد';

  @override
  String get close => 'إغلاق';

  @override
  String get yes => 'نعم';

  @override
  String get no => 'لا';

  @override
  String get savedOfflineWillSync =>
      'حُفظ دون اتصال — ستتم المزامنة عند الاتصال';

  @override
  String get saving => 'جارٍ الحفظ...';

  @override
  String get failedLoadClasses => 'تعذر تحميل الفصول';

  @override
  String get failedLoadStudents => 'تعذر تحميل الطلاب';

  @override
  String get checkConnectionTryAgain => 'تحقق من اتصالك وحاول مرة أخرى.';

  @override
  String todayDate(String date) {
    return 'اليوم — $date';
  }

  @override
  String capacityCount(int count) {
    return 'السعة $count';
  }

  @override
  String get done => 'تم';

  @override
  String get allPresent => 'الجميع حاضر';

  @override
  String get present => 'حاضر';

  @override
  String get absent => 'غائب';

  @override
  String get late => 'متأخر';

  @override
  String get excused => 'معذور';

  @override
  String attendanceCountSummary(int presentCount, int absentCount) {
    return '$presentCount حاضر · $absentCount غائب';
  }

  @override
  String get saveAttendance => 'حفظ الحضور';

  @override
  String get searchStudents => 'البحث عن الطلاب...';

  @override
  String attendanceSavedSummary(int presentCount, int absentCount) {
    return 'تم حفظ الحضور — $presentCount حاضر، $absentCount غائب';
  }

  @override
  String get undo => 'تراجع';

  @override
  String get failedSaveAttendance =>
      'تعذر حفظ الحضور. تحقق من اتصالك وحاول مرة أخرى.';

  @override
  String get enterGrades => 'إدخال الدرجات';

  @override
  String enterGradesForClass(String className) {
    return 'إدخال الدرجات — $className';
  }

  @override
  String get gradesSavedOffline =>
      'حُفظت الدرجات دون اتصال — ستتم مزامنتها عند الاتصال';

  @override
  String gradesSavedCount(int count) {
    return 'تم حفظ درجات $count من الطلاب';
  }

  @override
  String get failedSaveGrades => 'تعذر حفظ الدرجات';

  @override
  String get selectClassAssessment => 'اختر فصلاً وتقييماً للبدء';

  @override
  String get selectAssessment => 'اختر تقييماً';

  @override
  String get selectAssessmentLabel => 'اختيار التقييم';

  @override
  String get noStudentsEnrolled => 'لا يوجد طلاب مسجلون';

  @override
  String get selectClass => 'اختر الفصل';

  @override
  String get noAssessmentsForClass => 'لا توجد تقييمات لهذا الفصل';

  @override
  String assessmentOption(String name, String subject, int maxMarks) {
    return '$name ($subjectالحد الأقصى: $maxMarks)';
  }

  @override
  String studentsGraded(int filledCount, int totalCount) {
    return 'تم تقييم $filledCount من أصل $totalCount طالباً';
  }

  @override
  String get saveGrades => 'حفظ الدرجات';

  @override
  String get addRemarks => 'إضافة ملاحظات';

  @override
  String get gradeNotEntered => 'لم تُدخل';

  @override
  String get optionalRemarks => 'ملاحظات اختيارية...';

  @override
  String get mondayShort => 'الاث';

  @override
  String get tuesdayShort => 'الثلا';

  @override
  String get wednesdayShort => 'الأرب';

  @override
  String get thursdayShort => 'الخمي';

  @override
  String get fridayShort => 'الجم';

  @override
  String get saturdayShort => 'السبت';

  @override
  String get sundayShort => 'الأحد';

  @override
  String get failedLoadTimetable => 'تعذر تحميل الجدول';

  @override
  String get noClassesScheduled => 'لا توجد حصص مجدولة';

  @override
  String get classFallback => 'حصة';

  @override
  String get logClinicVisit => 'تسجيل زيارة العيادة';

  @override
  String get studentRequired => 'الطالب *';

  @override
  String get searchStudentHint => 'البحث بالاسم أو رقم القبول';

  @override
  String get selectStudentFromList => 'ابحث عن طالب واختره من القائمة';

  @override
  String get complaintRequiredLabel => 'الشكوى *';

  @override
  String get complaintRequired => 'الشكوى مطلوبة';

  @override
  String get diagnosis => 'التشخيص';

  @override
  String get treatment => 'العلاج';

  @override
  String get temperatureCelsius => 'درجة الحرارة (°م)';

  @override
  String get enterNumberCelsius => 'أدخل رقماً (°م)';

  @override
  String get temperatureRange => 'يجب أن تكون الحرارة بين 25 و45 °م';

  @override
  String get status => 'الحالة';

  @override
  String get returnToClass => 'العودة إلى الفصل';

  @override
  String get saveVisit => 'حفظ الزيارة';

  @override
  String get underObservation => 'تحت الملاحظة';

  @override
  String get discharged => 'غادر العيادة';

  @override
  String get admitted => 'تم إدخاله';

  @override
  String get referred => 'تمت إحالته';

  @override
  String get clinicVisitSaved => 'تم حفظ زيارة العيادة';

  @override
  String get clinicVisits => 'زيارات العيادة';

  @override
  String get logVisit => 'تسجيل زيارة';

  @override
  String get clinicVisit => 'زيارة العيادة';

  @override
  String get noClinicVisits => 'لا توجد زيارات للعيادة بعد';

  @override
  String get logVisitHint => 'اضغط «تسجيل زيارة» لتسجيل زيارة طالب.';

  @override
  String get syncFailed => 'فشلت المزامنة';

  @override
  String get needsReview => 'يحتاج إلى مراجعة';

  @override
  String get pendingSync => 'بانتظار المزامنة';

  @override
  String get couldNotSaveClinicVisit =>
      'تعذر حفظ زيارة العيادة. تحقق من التفاصيل وحاول مرة أخرى.';

  @override
  String get closeAttachment => 'إغلاق';

  @override
  String get attachImage => 'إرفاق صورة';

  @override
  String get typeMessage => 'اكتب رسالة...';

  @override
  String get sendPhoto => 'إرسال صورة';

  @override
  String get choosePhoto =>
      'اضغط على المربع للاختيار من الكاميرا أو مكتبة الصور.';

  @override
  String get noConversations => 'لا توجد محادثات بعد';

  @override
  String get startConversationHint => 'ابدأ محادثة جديدة باستخدام زر الإنشاء';

  @override
  String get failedLoadConversations => 'تعذر تحميل المحادثات';

  @override
  String get couldNotLoadMessages => 'تعذر تحميل الرسائل. تحقق من اتصالك.';

  @override
  String get noMessages => 'لا توجد رسائل بعد.\nأرسل الرسالة الأولى!';

  @override
  String get couldNotSendMessage =>
      'تعذر إرسال الرسالة. احتفظ بالمسودة وحاول مرة أخرى.';

  @override
  String get conversation => 'محادثة';

  @override
  String get newConversation => 'محادثة جديدة';

  @override
  String get selectConversation => 'اختر محادثة';

  @override
  String get conversationSavedOffline =>
      'حُفظت المحادثة دون اتصال — وستبدأ عند عودة الاتصال';

  @override
  String get couldNotStartConversation => 'تعذر بدء المحادثة';

  @override
  String get searchPeople => 'البحث عن أشخاص';

  @override
  String get failedLoadPeople => 'تعذر تحميل الأشخاص';

  @override
  String get noOneAvailable => 'لا يوجد شخص متاح للمراسلة';

  @override
  String get noMatches => 'لا توجد نتائج';

  @override
  String get payViaMpesa => 'الدفع عبر M-Pesa';

  @override
  String get amountToPay => 'المبلغ المطلوب';

  @override
  String outstandingAmount(String amount) {
    return 'المتبقي: $amount';
  }

  @override
  String get wholeKesAmount => 'مبلغ صحيح بعملة KES';

  @override
  String get partialPaymentHint => 'يمكنك إجراء دفعة جزئية';

  @override
  String invoiceLabel(String number) {
    return 'الفاتورة: $number';
  }

  @override
  String get mpesaPhoneNumber => 'رقم هاتف M-Pesa';

  @override
  String get kenyaPhoneFormat => 'التنسيق: 254XXXXXXXXX (كينيا)';

  @override
  String get invalidKenyaPhone => 'أدخل رقم هاتف كيني صالحاً (254XXXXXXXXX)';

  @override
  String get sendingToPhone => 'جارٍ الإرسال إلى هاتفك...';

  @override
  String payAmountViaMpesa(String amount) {
    return 'ادفع $amount عبر M-Pesa';
  }

  @override
  String get mpesaPromptInstruction =>
      'ستصلك مطالبة M-Pesa على هاتفك. أدخل رقمك السري لإكمال الدفع.';

  @override
  String get processingPayment => 'جارٍ معالجة الدفع';

  @override
  String get paymentPending => 'الدفع قيد الانتظار';

  @override
  String get paymentPendingHeadline => 'الدفع قيد الانتظار';

  @override
  String get checkYourPhone => 'تحقق من هاتفك';

  @override
  String get mpesaUnknownPending =>
      'تعذر تأكيد النتيجة النهائية لـ M-Pesa. ما زال دفعك قيد الانتظار ويمكن التحقق منه مرة أخرى.';

  @override
  String get mpesaPromptPendingInstruction =>
      'أُرسلت مطالبة M-Pesa إلى هاتفك.\nأدخل رقم M-Pesa السري لإكمال الدفع.';

  @override
  String get pendingNotFailure =>
      'ما زال التأكيد قيد الانتظار — وهذا ليس فشلاً.';

  @override
  String get waitingForConfirmation => 'في انتظار التأكيد...';

  @override
  String get checkStatus => 'التحقق من الحالة';

  @override
  String get paymentSuccessful => 'تم الدفع بنجاح';

  @override
  String get paymentFailed => 'فشل الدفع';

  @override
  String get paymentReceived => 'تم استلام الدفع!';

  @override
  String get confirmationPending => 'التأكيد قيد الانتظار';

  @override
  String receivedAmount(String amount) {
    return 'المستلم: $amount';
  }

  @override
  String balanceRemaining(String amount) {
    return 'الرصيد المتبقي: $amount';
  }

  @override
  String get paidInFull => 'مدفوع بالكامل';

  @override
  String receiptLabel(String number) {
    return 'الإيصال: $number';
  }

  @override
  String get mpesaReceiptPending =>
      'لم توفر M-Pesa تفاصيل الإيصال النهائية بعد. تحقق مرة أخرى عند توفر الاتصال.';

  @override
  String get paymentCouldNotComplete =>
      'تعذر إكمال الدفع. يرجى المحاولة مرة أخرى.';

  @override
  String get paymentTryAgain => 'حاول مرة أخرى';

  @override
  String get backToHome => 'العودة إلى الرئيسية';

  @override
  String maximumCharacters(int count) {
    return 'الحد الأقصى $count حرفاً';
  }

  @override
  String get invoiceUnavailable => 'هذه الفاتورة غير متاحة للدفع.';

  @override
  String get mpesaKesOnly => 'يتوفر M-Pesa للفواتير بعملة KES فقط.';

  @override
  String get belowWholeShilling => 'الرصيد أقل من الحد الأدنى للدفع بشلن كامل.';

  @override
  String get wholeKesOnly => 'يقبل M-Pesa مبالغ KES الصحيحة فقط.';

  @override
  String get positiveAmount => 'أدخل مبلغاً موجباً.';

  @override
  String get amountExceedsBalance => 'لا يمكن أن يتجاوز المبلغ الرصيد المستحق.';

  @override
  String offlineLastSynced(String age) {
    return 'غير متصل — آخر مزامنة $age';
  }

  @override
  String get justNow => 'الآن';

  @override
  String minutesAgo(int count) {
    return 'منذ $count د';
  }

  @override
  String hoursAgo(int count) {
    return 'منذ $count س';
  }

  @override
  String get selectClassToMarkAttendance => 'اختر صفاً لتسجيل الحضور';

  @override
  String get attendanceAlreadyMarked => 'تم تسجيل الحضور بالفعل';

  @override
  String daysAgo(int count) {
    return 'منذ $count ي';
  }

  @override
  String partialResultsNotice(int count) {
    return 'يتم عرض أول $count نتيجة. قد توجد نتائج أخرى.';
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
  String get logoutSyncFirst => 'زامن أولاً';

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
  String get payerTitle => 'دفعتك';

  @override
  String get payerLoading => 'جارٍ تحميل دفعتك';

  @override
  String get payerFeeAmount => 'مبلغ الرسوم';

  @override
  String get payerPendingLabel => 'المطابقة قيد الانتظار';

  @override
  String get payerPendingGuidance =>
      'نحن نتحقق من هذه الدفعة. قد يستغرق ذلك بضع دقائق. لا تدفع مرة أخرى.';

  @override
  String get payerWaitingLabel => 'في انتظار مزود الخدمة';

  @override
  String get payerWaitingGuidance =>
      'بدأت هذه الدفعة وهي في انتظار مزود الخدمة. لا تدفع مرة أخرى.';

  @override
  String get payerFailedLabel => 'لم تكتمل';

  @override
  String get payerFailedGuidance =>
      'أفاد مزود الخدمة بأن هذه الدفعة لم تكتمل. اسأل مكتب المدرسة قبل الدفع مرة أخرى.';

  @override
  String get payerUnknownLabel => 'الحالة غير متاحة';

  @override
  String get payerUnknownGuidance =>
      'لا يمكننا عرض هذه الحالة الآن. لا تدفع مرة أخرى؛ اسأل مكتب المدرسة.';

  @override
  String get payerAlternativesTitle => 'طرق أخرى للحصول على المساعدة';

  @override
  String get payerAlternativeOffice => 'اسأل مكتب المدرسة عن طرق أخرى للدفع.';

  @override
  String get payerAlternativeHelp =>
      'اطلب المساعدة من شخص في مكتب المدرسة. لا تحتاج إلى قراءة هذه الشاشة للحصول على المساعدة.';

  @override
  String get payerCheckAgain => 'تحقق مرة أخرى';

  @override
  String get payerFinish => 'إنهاء ومسح هذه الشاشة';

  @override
  String get payerClearedTitle => 'تم مسح هذه الشاشة';

  @override
  String get payerClearedBody => 'لا يُحفظ أي شيء عن دفعتك على هذا الجهاز.';

  @override
  String get payerAmountUnavailable => 'المبلغ غير متاح';
}
