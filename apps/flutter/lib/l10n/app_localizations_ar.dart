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
