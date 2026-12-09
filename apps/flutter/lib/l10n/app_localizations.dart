// gen-l10n's header-file option keeps the generated delegate list on the
// standalone design libraries without hand-editing generated output.
/// Native delegate sources are [GlobalMaterialLocalizations.delegate] and
/// [GlobalCupertinoLocalizations.delegate], shared by all generated locales.
library;

import 'package:brightpath/l10n/material_delegate.dart'
    as GlobalMaterialLocalizations;
import 'package:brightpath/l10n/cupertino_delegate.dart'
    as GlobalCupertinoLocalizations;

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_am.dart';
import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';
import 'app_localizations_fr.dart';
import 'app_localizations_ha.dart';
import 'app_localizations_sw.dart';
import 'app_localizations_yo.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
      : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations? of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations);
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
    delegate,
    GlobalMaterialLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
  ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('am'),
    Locale('ar'),
    Locale('en'),
    Locale('fr'),
    Locale('ha'),
    Locale('sw'),
    Locale('yo')
  ];

  /// The application title
  ///
  /// In en, this message translates to:
  /// **'BrightPath'**
  String get appTitle;

  /// No description provided for @clinic.
  ///
  /// In en, this message translates to:
  /// **'Clinic'**
  String get clinic;

  /// No description provided for @schoolClinic.
  ///
  /// In en, this message translates to:
  /// **'School clinic'**
  String get schoolClinic;

  /// No description provided for @worksOfflineSync.
  ///
  /// In en, this message translates to:
  /// **'Works offline — syncs when connected'**
  String get worksOfflineSync;

  /// No description provided for @todaysVisits.
  ///
  /// In en, this message translates to:
  /// **'Today\'s Visits'**
  String get todaysVisits;

  /// No description provided for @viewAll.
  ///
  /// In en, this message translates to:
  /// **'View all'**
  String get viewAll;

  /// No description provided for @noVisitsToday.
  ///
  /// In en, this message translates to:
  /// **'No visits logged yet today.'**
  String get noVisitsToday;

  /// No description provided for @visitsToday.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 visit today} other{{count} visits today}}'**
  String visitsToday(int count);

  /// No description provided for @goodMorning.
  ///
  /// In en, this message translates to:
  /// **'Good morning'**
  String get goodMorning;

  /// No description provided for @goodAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Good afternoon'**
  String get goodAfternoon;

  /// No description provided for @goodEvening.
  ///
  /// In en, this message translates to:
  /// **'Good evening'**
  String get goodEvening;

  /// Attendance screen title
  ///
  /// In en, this message translates to:
  /// **'Attendance'**
  String get attendance;

  /// Grades screen title
  ///
  /// In en, this message translates to:
  /// **'Grades'**
  String get grades;

  /// No description provided for @failedLoadGrades.
  ///
  /// In en, this message translates to:
  /// **'Failed to load grades'**
  String get failedLoadGrades;

  /// No description provided for @noGradesAvailable.
  ///
  /// In en, this message translates to:
  /// **'No grades available yet'**
  String get noGradesAvailable;

  /// No description provided for @subjectFallback.
  ///
  /// In en, this message translates to:
  /// **'Subject'**
  String get subjectFallback;

  /// Messages screen title
  ///
  /// In en, this message translates to:
  /// **'Messages'**
  String get messages;

  /// Timetable screen title
  ///
  /// In en, this message translates to:
  /// **'Timetable'**
  String get timetable;

  /// Settings screen title
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settings;

  /// Offline status label
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get offline;

  /// Sync in progress indicator
  ///
  /// In en, this message translates to:
  /// **'Syncing...'**
  String get syncPending;

  /// Confirmation that data was saved locally
  ///
  /// In en, this message translates to:
  /// **'Saved offline'**
  String get savedOffline;

  /// No description provided for @changesNeedReview.
  ///
  /// In en, this message translates to:
  /// **'{count} changes need review — a newer server version exists'**
  String changesNeedReview(int count);

  /// No description provided for @offlineChangesSync.
  ///
  /// In en, this message translates to:
  /// **'Offline — changes will sync when connected'**
  String get offlineChangesSync;

  /// No description provided for @changesSyncing.
  ///
  /// In en, this message translates to:
  /// **'{count} changes syncing...'**
  String changesSyncing(int count);

  /// No description provided for @syncFailures.
  ///
  /// In en, this message translates to:
  /// **'{count} sync failures'**
  String syncFailures(int count);

  /// No description provided for @allSynced.
  ///
  /// In en, this message translates to:
  /// **'All synced'**
  String get allSynced;

  /// Retry action button
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get retry;

  /// Cancel action button
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// Save action button
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// Search action / placeholder
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get search;

  /// Empty state message
  ///
  /// In en, this message translates to:
  /// **'No data available'**
  String get noData;

  /// Dashboard screen title
  ///
  /// In en, this message translates to:
  /// **'Dashboard'**
  String get dashboard;

  /// Students section title
  ///
  /// In en, this message translates to:
  /// **'Students'**
  String get students;

  /// Teachers section title
  ///
  /// In en, this message translates to:
  /// **'Teachers'**
  String get teachers;

  /// Parents section title
  ///
  /// In en, this message translates to:
  /// **'Parents'**
  String get parents;

  /// Classes section title
  ///
  /// In en, this message translates to:
  /// **'Classes'**
  String get classes;

  /// Subjects section title
  ///
  /// In en, this message translates to:
  /// **'Subjects'**
  String get subjects;

  /// Fees section title
  ///
  /// In en, this message translates to:
  /// **'Fees'**
  String get fees;

  /// No description provided for @studentFees.
  ///
  /// In en, this message translates to:
  /// **'{name} — Fees'**
  String studentFees(String name);

  /// No description provided for @failedLoadFees.
  ///
  /// In en, this message translates to:
  /// **'Failed to load fees'**
  String get failedLoadFees;

  /// No description provided for @noOutstandingFees.
  ///
  /// In en, this message translates to:
  /// **'No outstanding fees'**
  String get noOutstandingFees;

  /// No description provided for @totalOutstanding.
  ///
  /// In en, this message translates to:
  /// **'Total Outstanding'**
  String get totalOutstanding;

  /// No description provided for @balanceDue.
  ///
  /// In en, this message translates to:
  /// **'Balance Due'**
  String get balanceDue;

  /// No description provided for @invoicePending.
  ///
  /// In en, this message translates to:
  /// **'PENDING'**
  String get invoicePending;

  /// No description provided for @invoicePartial.
  ///
  /// In en, this message translates to:
  /// **'PARTIAL'**
  String get invoicePartial;

  /// No description provided for @invoiceOverdue.
  ///
  /// In en, this message translates to:
  /// **'OVERDUE'**
  String get invoiceOverdue;

  /// No description provided for @invoicePaid.
  ///
  /// In en, this message translates to:
  /// **'PAID'**
  String get invoicePaid;

  /// Reports section title
  ///
  /// In en, this message translates to:
  /// **'Reports'**
  String get reports;

  /// Notifications section title
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notifications;

  /// Profile screen title
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get profile;

  /// Log out action
  ///
  /// In en, this message translates to:
  /// **'Log out'**
  String get logout;

  /// Log in action
  ///
  /// In en, this message translates to:
  /// **'Log in'**
  String get login;

  /// Email field label
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get email;

  /// Password field label
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// Forgot password link
  ///
  /// In en, this message translates to:
  /// **'Forgot password?'**
  String get forgotPassword;

  /// Welcome greeting
  ///
  /// In en, this message translates to:
  /// **'Welcome'**
  String get welcome;

  /// Loading indicator text
  ///
  /// In en, this message translates to:
  /// **'Loading...'**
  String get loading;

  /// Generic error title
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get error;

  /// Try again action
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get tryAgain;

  /// Delete action
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get delete;

  /// Edit action
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get edit;

  /// Add action
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get add;

  /// Confirm action
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get confirm;

  /// Close action
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get close;

  /// Yes confirmation
  ///
  /// In en, this message translates to:
  /// **'Yes'**
  String get yes;

  /// No confirmation
  ///
  /// In en, this message translates to:
  /// **'No'**
  String get no;

  /// No description provided for @savedOfflineWillSync.
  ///
  /// In en, this message translates to:
  /// **'Saved offline — will sync when connected'**
  String get savedOfflineWillSync;

  /// No description provided for @saving.
  ///
  /// In en, this message translates to:
  /// **'Saving...'**
  String get saving;

  /// No description provided for @failedLoadClasses.
  ///
  /// In en, this message translates to:
  /// **'Failed to load classes'**
  String get failedLoadClasses;

  /// No description provided for @failedLoadStudents.
  ///
  /// In en, this message translates to:
  /// **'Failed to load students'**
  String get failedLoadStudents;

  /// No description provided for @checkConnectionTryAgain.
  ///
  /// In en, this message translates to:
  /// **'Check your connection and try again.'**
  String get checkConnectionTryAgain;

  /// No description provided for @todayDate.
  ///
  /// In en, this message translates to:
  /// **'Today — {date}'**
  String todayDate(String date);

  /// No description provided for @capacityCount.
  ///
  /// In en, this message translates to:
  /// **'capacity {count}'**
  String capacityCount(int count);

  /// No description provided for @done.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get done;

  /// No description provided for @allPresent.
  ///
  /// In en, this message translates to:
  /// **'All Present'**
  String get allPresent;

  /// No description provided for @present.
  ///
  /// In en, this message translates to:
  /// **'Present'**
  String get present;

  /// No description provided for @absent.
  ///
  /// In en, this message translates to:
  /// **'Absent'**
  String get absent;

  /// No description provided for @late.
  ///
  /// In en, this message translates to:
  /// **'Late'**
  String get late;

  /// No description provided for @excused.
  ///
  /// In en, this message translates to:
  /// **'Excused'**
  String get excused;

  /// No description provided for @attendanceCountSummary.
  ///
  /// In en, this message translates to:
  /// **'{presentCount} Present · {absentCount} Absent'**
  String attendanceCountSummary(int presentCount, int absentCount);

  /// No description provided for @saveAttendance.
  ///
  /// In en, this message translates to:
  /// **'Save Attendance'**
  String get saveAttendance;

  /// No description provided for @searchStudents.
  ///
  /// In en, this message translates to:
  /// **'Search students...'**
  String get searchStudents;

  /// No description provided for @attendanceSavedSummary.
  ///
  /// In en, this message translates to:
  /// **'Attendance saved — {presentCount} present, {absentCount} absent'**
  String attendanceSavedSummary(int presentCount, int absentCount);

  /// No description provided for @undo.
  ///
  /// In en, this message translates to:
  /// **'Undo'**
  String get undo;

  /// No description provided for @failedSaveAttendance.
  ///
  /// In en, this message translates to:
  /// **'Could not save attendance. Check your connection and try again.'**
  String get failedSaveAttendance;

  /// No description provided for @enterGrades.
  ///
  /// In en, this message translates to:
  /// **'Enter Grades'**
  String get enterGrades;

  /// No description provided for @enterGradesForClass.
  ///
  /// In en, this message translates to:
  /// **'Enter Grades — {className}'**
  String enterGradesForClass(String className);

  /// No description provided for @gradesSavedOffline.
  ///
  /// In en, this message translates to:
  /// **'Grades saved offline — will sync when connected'**
  String get gradesSavedOffline;

  /// No description provided for @gradesSavedCount.
  ///
  /// In en, this message translates to:
  /// **'Grades saved for {count} students'**
  String gradesSavedCount(int count);

  /// No description provided for @failedSaveGrades.
  ///
  /// In en, this message translates to:
  /// **'Failed to save grades'**
  String get failedSaveGrades;

  /// No description provided for @selectClassAssessment.
  ///
  /// In en, this message translates to:
  /// **'Select a class and assessment to begin'**
  String get selectClassAssessment;

  /// No description provided for @selectAssessment.
  ///
  /// In en, this message translates to:
  /// **'Select an assessment'**
  String get selectAssessment;

  /// No description provided for @selectAssessmentLabel.
  ///
  /// In en, this message translates to:
  /// **'Select Assessment'**
  String get selectAssessmentLabel;

  /// No description provided for @noStudentsEnrolled.
  ///
  /// In en, this message translates to:
  /// **'No students enrolled'**
  String get noStudentsEnrolled;

  /// No description provided for @selectClass.
  ///
  /// In en, this message translates to:
  /// **'Select Class'**
  String get selectClass;

  /// No description provided for @noAssessmentsForClass.
  ///
  /// In en, this message translates to:
  /// **'No assessments found for this class'**
  String get noAssessmentsForClass;

  /// No description provided for @assessmentOption.
  ///
  /// In en, this message translates to:
  /// **'{name} ({subject}max: {maxMarks})'**
  String assessmentOption(String name, String subject, int maxMarks);

  /// No description provided for @studentsGraded.
  ///
  /// In en, this message translates to:
  /// **'{filledCount} of {totalCount} students graded'**
  String studentsGraded(int filledCount, int totalCount);

  /// No description provided for @saveGrades.
  ///
  /// In en, this message translates to:
  /// **'Save Grades'**
  String get saveGrades;

  /// No description provided for @addRemarks.
  ///
  /// In en, this message translates to:
  /// **'Add remarks'**
  String get addRemarks;

  /// Shown for a mark that has not been entered yet (FR-018): never shown as zero or published.
  ///
  /// In en, this message translates to:
  /// **'Not entered'**
  String get gradeNotEntered;

  /// No description provided for @optionalRemarks.
  ///
  /// In en, this message translates to:
  /// **'Optional remarks...'**
  String get optionalRemarks;

  /// No description provided for @mondayShort.
  ///
  /// In en, this message translates to:
  /// **'Mon'**
  String get mondayShort;

  /// No description provided for @tuesdayShort.
  ///
  /// In en, this message translates to:
  /// **'Tue'**
  String get tuesdayShort;

  /// No description provided for @wednesdayShort.
  ///
  /// In en, this message translates to:
  /// **'Wed'**
  String get wednesdayShort;

  /// No description provided for @thursdayShort.
  ///
  /// In en, this message translates to:
  /// **'Thu'**
  String get thursdayShort;

  /// No description provided for @fridayShort.
  ///
  /// In en, this message translates to:
  /// **'Fri'**
  String get fridayShort;

  /// No description provided for @saturdayShort.
  ///
  /// In en, this message translates to:
  /// **'Sat'**
  String get saturdayShort;

  /// No description provided for @sundayShort.
  ///
  /// In en, this message translates to:
  /// **'Sun'**
  String get sundayShort;

  /// No description provided for @failedLoadTimetable.
  ///
  /// In en, this message translates to:
  /// **'Failed to load timetable'**
  String get failedLoadTimetable;

  /// No description provided for @noClassesScheduled.
  ///
  /// In en, this message translates to:
  /// **'No classes scheduled'**
  String get noClassesScheduled;

  /// No description provided for @classFallback.
  ///
  /// In en, this message translates to:
  /// **'Class'**
  String get classFallback;

  /// No description provided for @logClinicVisit.
  ///
  /// In en, this message translates to:
  /// **'Log Clinic Visit'**
  String get logClinicVisit;

  /// No description provided for @studentRequired.
  ///
  /// In en, this message translates to:
  /// **'Student *'**
  String get studentRequired;

  /// No description provided for @searchStudentHint.
  ///
  /// In en, this message translates to:
  /// **'Search by name or admission number'**
  String get searchStudentHint;

  /// No description provided for @selectStudentFromList.
  ///
  /// In en, this message translates to:
  /// **'Search and select a student from the list'**
  String get selectStudentFromList;

  /// No description provided for @complaintRequiredLabel.
  ///
  /// In en, this message translates to:
  /// **'Complaint *'**
  String get complaintRequiredLabel;

  /// No description provided for @complaintRequired.
  ///
  /// In en, this message translates to:
  /// **'Complaint is required'**
  String get complaintRequired;

  /// No description provided for @diagnosis.
  ///
  /// In en, this message translates to:
  /// **'Diagnosis'**
  String get diagnosis;

  /// No description provided for @treatment.
  ///
  /// In en, this message translates to:
  /// **'Treatment'**
  String get treatment;

  /// No description provided for @temperatureCelsius.
  ///
  /// In en, this message translates to:
  /// **'Temperature (°C)'**
  String get temperatureCelsius;

  /// No description provided for @enterNumberCelsius.
  ///
  /// In en, this message translates to:
  /// **'Enter a number (°C)'**
  String get enterNumberCelsius;

  /// No description provided for @temperatureRange.
  ///
  /// In en, this message translates to:
  /// **'Temperature must be between 25 and 45 °C'**
  String get temperatureRange;

  /// No description provided for @status.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get status;

  /// No description provided for @returnToClass.
  ///
  /// In en, this message translates to:
  /// **'Return to class'**
  String get returnToClass;

  /// No description provided for @saveVisit.
  ///
  /// In en, this message translates to:
  /// **'Save Visit'**
  String get saveVisit;

  /// No description provided for @underObservation.
  ///
  /// In en, this message translates to:
  /// **'Under observation'**
  String get underObservation;

  /// No description provided for @discharged.
  ///
  /// In en, this message translates to:
  /// **'Discharged'**
  String get discharged;

  /// No description provided for @admitted.
  ///
  /// In en, this message translates to:
  /// **'Admitted'**
  String get admitted;

  /// No description provided for @referred.
  ///
  /// In en, this message translates to:
  /// **'Referred'**
  String get referred;

  /// No description provided for @clinicVisitSaved.
  ///
  /// In en, this message translates to:
  /// **'Clinic visit saved'**
  String get clinicVisitSaved;

  /// No description provided for @clinicVisits.
  ///
  /// In en, this message translates to:
  /// **'Clinic Visits'**
  String get clinicVisits;

  /// No description provided for @logVisit.
  ///
  /// In en, this message translates to:
  /// **'Log Visit'**
  String get logVisit;

  /// No description provided for @clinicVisit.
  ///
  /// In en, this message translates to:
  /// **'Clinic visit'**
  String get clinicVisit;

  /// No description provided for @noClinicVisits.
  ///
  /// In en, this message translates to:
  /// **'No clinic visits yet'**
  String get noClinicVisits;

  /// No description provided for @logVisitHint.
  ///
  /// In en, this message translates to:
  /// **'Tap \"Log Visit\" to record a student visit.'**
  String get logVisitHint;

  /// No description provided for @syncFailed.
  ///
  /// In en, this message translates to:
  /// **'Sync failed'**
  String get syncFailed;

  /// No description provided for @needsReview.
  ///
  /// In en, this message translates to:
  /// **'Needs review'**
  String get needsReview;

  /// No description provided for @pendingSync.
  ///
  /// In en, this message translates to:
  /// **'Pending sync'**
  String get pendingSync;

  /// No description provided for @couldNotSaveClinicVisit.
  ///
  /// In en, this message translates to:
  /// **'Could not save the clinic visit. Check the details and try again.'**
  String get couldNotSaveClinicVisit;

  /// No description provided for @closeAttachment.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get closeAttachment;

  /// No description provided for @attachImage.
  ///
  /// In en, this message translates to:
  /// **'Attach image'**
  String get attachImage;

  /// No description provided for @typeMessage.
  ///
  /// In en, this message translates to:
  /// **'Type a message...'**
  String get typeMessage;

  /// No description provided for @sendPhoto.
  ///
  /// In en, this message translates to:
  /// **'Send a photo'**
  String get sendPhoto;

  /// No description provided for @choosePhoto.
  ///
  /// In en, this message translates to:
  /// **'Tap the box to choose from your camera or photo library.'**
  String get choosePhoto;

  /// No description provided for @noConversations.
  ///
  /// In en, this message translates to:
  /// **'No conversations yet'**
  String get noConversations;

  /// No description provided for @startConversationHint.
  ///
  /// In en, this message translates to:
  /// **'Start a new conversation using the compose button'**
  String get startConversationHint;

  /// No description provided for @failedLoadConversations.
  ///
  /// In en, this message translates to:
  /// **'Failed to load conversations'**
  String get failedLoadConversations;

  /// No description provided for @couldNotLoadMessages.
  ///
  /// In en, this message translates to:
  /// **'Could not load messages. Check your connection.'**
  String get couldNotLoadMessages;

  /// No description provided for @noMessages.
  ///
  /// In en, this message translates to:
  /// **'No messages yet.\nSend the first message!'**
  String get noMessages;

  /// No description provided for @couldNotSendMessage.
  ///
  /// In en, this message translates to:
  /// **'Could not send the message. Keep your draft and try again.'**
  String get couldNotSendMessage;

  /// No description provided for @conversation.
  ///
  /// In en, this message translates to:
  /// **'Conversation'**
  String get conversation;

  /// No description provided for @newConversation.
  ///
  /// In en, this message translates to:
  /// **'New conversation'**
  String get newConversation;

  /// No description provided for @selectConversation.
  ///
  /// In en, this message translates to:
  /// **'Select a conversation'**
  String get selectConversation;

  /// No description provided for @conversationSavedOffline.
  ///
  /// In en, this message translates to:
  /// **'Conversation saved offline — will start on reconnect'**
  String get conversationSavedOffline;

  /// No description provided for @couldNotStartConversation.
  ///
  /// In en, this message translates to:
  /// **'Could not start conversation'**
  String get couldNotStartConversation;

  /// No description provided for @searchPeople.
  ///
  /// In en, this message translates to:
  /// **'Search people'**
  String get searchPeople;

  /// No description provided for @failedLoadPeople.
  ///
  /// In en, this message translates to:
  /// **'Failed to load people'**
  String get failedLoadPeople;

  /// No description provided for @noOneAvailable.
  ///
  /// In en, this message translates to:
  /// **'No one available to message'**
  String get noOneAvailable;

  /// No description provided for @noMatches.
  ///
  /// In en, this message translates to:
  /// **'No matches'**
  String get noMatches;

  /// No description provided for @payViaMpesa.
  ///
  /// In en, this message translates to:
  /// **'Pay via M-Pesa'**
  String get payViaMpesa;

  /// No description provided for @amountToPay.
  ///
  /// In en, this message translates to:
  /// **'Amount to Pay'**
  String get amountToPay;

  /// No description provided for @outstandingAmount.
  ///
  /// In en, this message translates to:
  /// **'Outstanding: {amount}'**
  String outstandingAmount(String amount);

  /// No description provided for @wholeKesAmount.
  ///
  /// In en, this message translates to:
  /// **'Whole KES amount'**
  String get wholeKesAmount;

  /// No description provided for @partialPaymentHint.
  ///
  /// In en, this message translates to:
  /// **'You may make a partial payment'**
  String get partialPaymentHint;

  /// No description provided for @invoiceLabel.
  ///
  /// In en, this message translates to:
  /// **'Invoice: {number}'**
  String invoiceLabel(String number);

  /// No description provided for @mpesaPhoneNumber.
  ///
  /// In en, this message translates to:
  /// **'M-Pesa Phone Number'**
  String get mpesaPhoneNumber;

  /// No description provided for @kenyaPhoneFormat.
  ///
  /// In en, this message translates to:
  /// **'Format: 254XXXXXXXXX (Kenya)'**
  String get kenyaPhoneFormat;

  /// No description provided for @invalidKenyaPhone.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid Kenyan phone number (254XXXXXXXXX)'**
  String get invalidKenyaPhone;

  /// No description provided for @sendingToPhone.
  ///
  /// In en, this message translates to:
  /// **'Sending to your phone...'**
  String get sendingToPhone;

  /// No description provided for @payAmountViaMpesa.
  ///
  /// In en, this message translates to:
  /// **'Pay {amount} via M-Pesa'**
  String payAmountViaMpesa(String amount);

  /// No description provided for @mpesaPromptInstruction.
  ///
  /// In en, this message translates to:
  /// **'You will receive an M-Pesa prompt on your phone. Enter your PIN to complete the payment.'**
  String get mpesaPromptInstruction;

  /// No description provided for @processingPayment.
  ///
  /// In en, this message translates to:
  /// **'Processing Payment'**
  String get processingPayment;

  /// No description provided for @paymentPending.
  ///
  /// In en, this message translates to:
  /// **'Payment Pending'**
  String get paymentPending;

  /// No description provided for @paymentPendingHeadline.
  ///
  /// In en, this message translates to:
  /// **'Payment pending'**
  String get paymentPendingHeadline;

  /// No description provided for @checkYourPhone.
  ///
  /// In en, this message translates to:
  /// **'Check your phone'**
  String get checkYourPhone;

  /// No description provided for @mpesaUnknownPending.
  ///
  /// In en, this message translates to:
  /// **'We could not confirm the final M-Pesa outcome. Your payment is still pending and can be checked again.'**
  String get mpesaUnknownPending;

  /// No description provided for @mpesaPromptPendingInstruction.
  ///
  /// In en, this message translates to:
  /// **'An M-Pesa prompt has been sent to your phone.\nEnter your M-Pesa PIN to complete the payment.'**
  String get mpesaPromptPendingInstruction;

  /// No description provided for @pendingNotFailure.
  ///
  /// In en, this message translates to:
  /// **'Confirmation remains pending — this is not a failure.'**
  String get pendingNotFailure;

  /// No description provided for @waitingForConfirmation.
  ///
  /// In en, this message translates to:
  /// **'Waiting for confirmation...'**
  String get waitingForConfirmation;

  /// No description provided for @checkStatus.
  ///
  /// In en, this message translates to:
  /// **'Check Status'**
  String get checkStatus;

  /// No description provided for @paymentSuccessful.
  ///
  /// In en, this message translates to:
  /// **'Payment Successful'**
  String get paymentSuccessful;

  /// No description provided for @paymentFailed.
  ///
  /// In en, this message translates to:
  /// **'Payment Failed'**
  String get paymentFailed;

  /// No description provided for @paymentReceived.
  ///
  /// In en, this message translates to:
  /// **'Payment Received!'**
  String get paymentReceived;

  /// No description provided for @confirmationPending.
  ///
  /// In en, this message translates to:
  /// **'Confirmation pending'**
  String get confirmationPending;

  /// No description provided for @receivedAmount.
  ///
  /// In en, this message translates to:
  /// **'Received: {amount}'**
  String receivedAmount(String amount);

  /// No description provided for @balanceRemaining.
  ///
  /// In en, this message translates to:
  /// **'Balance remaining: {amount}'**
  String balanceRemaining(String amount);

  /// No description provided for @paidInFull.
  ///
  /// In en, this message translates to:
  /// **'Paid in full'**
  String get paidInFull;

  /// No description provided for @receiptLabel.
  ///
  /// In en, this message translates to:
  /// **'Receipt: {number}'**
  String receiptLabel(String number);

  /// No description provided for @mpesaReceiptPending.
  ///
  /// In en, this message translates to:
  /// **'M-Pesa has not supplied the final receipt details yet. Check again when you have a connection.'**
  String get mpesaReceiptPending;

  /// No description provided for @paymentCouldNotComplete.
  ///
  /// In en, this message translates to:
  /// **'The payment could not be completed. Please try again.'**
  String get paymentCouldNotComplete;

  /// No description provided for @paymentTryAgain.
  ///
  /// In en, this message translates to:
  /// **'Try Again'**
  String get paymentTryAgain;

  /// No description provided for @backToHome.
  ///
  /// In en, this message translates to:
  /// **'Back to Home'**
  String get backToHome;

  /// No description provided for @maximumCharacters.
  ///
  /// In en, this message translates to:
  /// **'Maximum {count} characters'**
  String maximumCharacters(int count);

  /// No description provided for @invoiceUnavailable.
  ///
  /// In en, this message translates to:
  /// **'This invoice is not available for payment.'**
  String get invoiceUnavailable;

  /// No description provided for @mpesaKesOnly.
  ///
  /// In en, this message translates to:
  /// **'M-Pesa is available only for KES invoices.'**
  String get mpesaKesOnly;

  /// No description provided for @belowWholeShilling.
  ///
  /// In en, this message translates to:
  /// **'The balance is below the minimum whole-shilling payment.'**
  String get belowWholeShilling;

  /// No description provided for @wholeKesOnly.
  ///
  /// In en, this message translates to:
  /// **'M-Pesa accepts whole KES amounts only.'**
  String get wholeKesOnly;

  /// No description provided for @positiveAmount.
  ///
  /// In en, this message translates to:
  /// **'Enter a positive amount.'**
  String get positiveAmount;

  /// No description provided for @amountExceedsBalance.
  ///
  /// In en, this message translates to:
  /// **'Amount cannot exceed the outstanding balance.'**
  String get amountExceedsBalance;

  /// No description provided for @offlineLastSynced.
  ///
  /// In en, this message translates to:
  /// **'Offline — last synced {age}'**
  String offlineLastSynced(String age);

  /// No description provided for @justNow.
  ///
  /// In en, this message translates to:
  /// **'just now'**
  String get justNow;

  /// No description provided for @minutesAgo.
  ///
  /// In en, this message translates to:
  /// **'{count}m ago'**
  String minutesAgo(int count);

  /// No description provided for @hoursAgo.
  ///
  /// In en, this message translates to:
  /// **'{count}h ago'**
  String hoursAgo(int count);

  /// No description provided for @selectClassToMarkAttendance.
  ///
  /// In en, this message translates to:
  /// **'Select a class to mark attendance'**
  String get selectClassToMarkAttendance;

  /// No description provided for @attendanceAlreadyMarked.
  ///
  /// In en, this message translates to:
  /// **'Attendance already marked'**
  String get attendanceAlreadyMarked;

  /// No description provided for @daysAgo.
  ///
  /// In en, this message translates to:
  /// **'{count}d ago'**
  String daysAgo(int count);

  /// No description provided for @partialResultsNotice.
  ///
  /// In en, this message translates to:
  /// **'Showing the first {count} results. More may exist.'**
  String partialResultsNotice(int count);

  /// No description provided for @timetableNoPublishedVersion.
  ///
  /// In en, this message translates to:
  /// **'No timetable published yet'**
  String get timetableNoPublishedVersion;

  /// No description provided for @timetableUnavailableTitle.
  ///
  /// In en, this message translates to:
  /// **'Timetable unavailable'**
  String get timetableUnavailableTitle;

  /// No description provided for @timetableUnavailableBody.
  ///
  /// In en, this message translates to:
  /// **'This timetable is not available to you right now.'**
  String get timetableUnavailableBody;

  /// No description provided for @timetableLockedTitle.
  ///
  /// In en, this message translates to:
  /// **'Timetable locked'**
  String get timetableLockedTitle;

  /// No description provided for @timetableLockedBody.
  ///
  /// In en, this message translates to:
  /// **'Your access to this timetable changed, so it was removed from this device.'**
  String get timetableLockedBody;

  /// No description provided for @timetableExpiredTitle.
  ///
  /// In en, this message translates to:
  /// **'Expired - reconnect to refresh'**
  String get timetableExpiredTitle;

  /// No description provided for @timetableExpiredBody.
  ///
  /// In en, this message translates to:
  /// **'This timetable expired offline. Connect to refresh.'**
  String get timetableExpiredBody;

  /// No description provided for @timetableWithdrawnTitle.
  ///
  /// In en, this message translates to:
  /// **'There is no current timetable'**
  String get timetableWithdrawnTitle;

  /// No description provided for @timetableWithdrawnOn.
  ///
  /// In en, this message translates to:
  /// **'This timetable was withdrawn on {date}.'**
  String timetableWithdrawnOn(String date);

  /// No description provided for @timetableWithdrawalScheduled.
  ///
  /// In en, this message translates to:
  /// **'This timetable will be withdrawn on {date}.'**
  String timetableWithdrawalScheduled(String date);

  /// No description provided for @timetableReplacedOn.
  ///
  /// In en, this message translates to:
  /// **'This timetable was replaced on {date}. You are seeing the new one.'**
  String timetableReplacedOn(String date);

  /// No description provided for @timetableVersionLabel.
  ///
  /// In en, this message translates to:
  /// **'Version {number} · {timezone}'**
  String timetableVersionLabel(int number, String timezone);

  /// No description provided for @timetablePublishedLabel.
  ///
  /// In en, this message translates to:
  /// **'Published timetable · {timezone}'**
  String timetablePublishedLabel(String timezone);

  /// No description provided for @timetableLastUpdated.
  ///
  /// In en, this message translates to:
  /// **'Last updated {age}'**
  String timetableLastUpdated(String age);

  /// No description provided for @timetableMayBeOutdated.
  ///
  /// In en, this message translates to:
  /// **'This copy may be out of date.'**
  String get timetableMayBeOutdated;

  /// No description provided for @timetableDstNote.
  ///
  /// In en, this message translates to:
  /// **'Clocks change on {date}. Times shown are school time ({timezone}).'**
  String timetableDstNote(String date, String timezone);

  /// No description provided for @timetableSlotSemantics.
  ///
  /// In en, this message translates to:
  /// **'{subject}, {room}, {start} to {end}'**
  String timetableSlotSemantics(
      String subject, String room, String start, String end);

  /// No description provided for @timetableSlotSemanticsNoRoom.
  ///
  /// In en, this message translates to:
  /// **'{subject}, {start} to {end}'**
  String timetableSlotSemanticsNoRoom(String subject, String start, String end);

  /// Native Offline section title (feature 27 US-27.4)
  ///
  /// In en, this message translates to:
  /// **'Works offline'**
  String get offlineSectionTitle;

  /// Offline section introduction
  ///
  /// In en, this message translates to:
  /// **'Only the tasks listed here can be used without a connection.'**
  String get offlineSectionIntro;

  /// Offline section empty state when the release admits no offline operation
  ///
  /// In en, this message translates to:
  /// **'Nothing works offline in this release. Your work is saved only when you are connected.'**
  String get offlineSectionEmpty;

  /// Offline operation status: ready
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get offlineStatusReady;

  /// Offline operation status: records waiting
  ///
  /// In en, this message translates to:
  /// **'{count} waiting to sync'**
  String offlineStatusQueued(int count);

  /// Offline operation status: records need the user
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get offlineStatusNeedsAttention;

  /// Offline operation status: needs connectivity
  ///
  /// In en, this message translates to:
  /// **'Needs a connection to finish.'**
  String get offlineStatusNeedsConnection;

  /// Settlement note: never shown as saved
  ///
  /// In en, this message translates to:
  /// **'Pending reconciliation until the school\'s records confirm it.'**
  String get offlinePendingReconciliation;

  /// Offline operation label
  ///
  /// In en, this message translates to:
  /// **'Attendance'**
  String get offlineOperationAttendance;

  /// Offline operation label
  ///
  /// In en, this message translates to:
  /// **'Grades'**
  String get offlineOperationGrades;

  /// Offline operation label
  ///
  /// In en, this message translates to:
  /// **'Clinic visits'**
  String get offlineOperationClinicVisits;

  /// Offline operation label
  ///
  /// In en, this message translates to:
  /// **'Security rounds'**
  String get offlineOperationSecurityRounds;

  /// Offline operation label
  ///
  /// In en, this message translates to:
  /// **'Incident reports'**
  String get offlineOperationIncidents;

  /// Offline operation label
  ///
  /// In en, this message translates to:
  /// **'New conversations'**
  String get offlineOperationConversations;

  /// Offline operation label
  ///
  /// In en, this message translates to:
  /// **'Messages'**
  String get offlineOperationMessages;

  /// Offline operation label
  ///
  /// In en, this message translates to:
  /// **'File uploads'**
  String get offlineOperationFileUploads;

  /// Offline operation label: payment settlement
  ///
  /// In en, this message translates to:
  /// **'Fee payment'**
  String get offlineOperationFeePayment;

  /// Offline operation label fallback
  ///
  /// In en, this message translates to:
  /// **'School task'**
  String get offlineOperationOther;

  /// No description provided for @profileUnavailableTitle.
  ///
  /// In en, this message translates to:
  /// **'This is not available for your school profile'**
  String get profileUnavailableTitle;

  /// No description provided for @profileUnavailableBody.
  ///
  /// In en, this message translates to:
  /// **'Contact your administrator if you need it.'**
  String get profileUnavailableBody;

  /// No description provided for @profileUnavailableContactAdmin.
  ///
  /// In en, this message translates to:
  /// **'Contact your administrator'**
  String get profileUnavailableContactAdmin;

  /// No description provided for @profileUnavailableGoHome.
  ///
  /// In en, this message translates to:
  /// **'Go to home'**
  String get profileUnavailableGoHome;

  /// No description provided for @profileUnavailableSemantics.
  ///
  /// In en, this message translates to:
  /// **'Not available for your school profile'**
  String get profileUnavailableSemantics;

  /// No description provided for @syncProfileUnavailableNote.
  ///
  /// In en, this message translates to:
  /// **'Not available for your school profile. Your work is kept; it has not been saved.'**
  String get syncProfileUnavailableNote;

  /// Teacher home entry to the native Offline section (feature 27 US-27.4)
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get offlineEntryLabel;

  /// Screen-reader label for the Offline section entry (feature 27 US-27.4)
  ///
  /// In en, this message translates to:
  /// **'Open the Offline section'**
  String get offlineEntrySemantics;

  /// No description provided for @timetableLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading timetable'**
  String get timetableLoading;

  /// No description provided for @timetableSubjectFallback.
  ///
  /// In en, this message translates to:
  /// **'Subject'**
  String get timetableSubjectFallback;

  /// No description provided for @timetableRoomFallback.
  ///
  /// In en, this message translates to:
  /// **'Room'**
  String get timetableRoomFallback;

  /// No description provided for @syncStatusSynchronized.
  ///
  /// In en, this message translates to:
  /// **'All changes synced'**
  String get syncStatusSynchronized;

  /// No description provided for @syncStatusPending.
  ///
  /// In en, this message translates to:
  /// **'Changes waiting to sync'**
  String get syncStatusPending;

  /// No description provided for @syncStatusAttention.
  ///
  /// In en, this message translates to:
  /// **'Changes need your attention'**
  String get syncStatusAttention;

  /// No description provided for @syncStatusUnreachable.
  ///
  /// In en, this message translates to:
  /// **'Not synchronized: the BrightPath server is unreachable'**
  String get syncStatusUnreachable;

  /// No description provided for @syncStatusReview.
  ///
  /// In en, this message translates to:
  /// **'Review'**
  String get syncStatusReview;

  /// No description provided for @syncStatusSemantics.
  ///
  /// In en, this message translates to:
  /// **'Sync status: {status}'**
  String syncStatusSemantics(String status);

  /// No description provided for @syncConflictTitle.
  ///
  /// In en, this message translates to:
  /// **'Sync conflict'**
  String get syncConflictTitle;

  /// No description provided for @syncConflictExplicit.
  ///
  /// In en, this message translates to:
  /// **'These versions conflict. Both are kept until someone with current authority resolves the conflict.'**
  String get syncConflictExplicit;

  /// No description provided for @syncConflictAuthoredVersion.
  ///
  /// In en, this message translates to:
  /// **'Your version (authored)'**
  String get syncConflictAuthoredVersion;

  /// No description provided for @syncConflictServerVersion.
  ///
  /// In en, this message translates to:
  /// **'Server version'**
  String get syncConflictServerVersion;

  /// No description provided for @syncConflictNoServerVersion.
  ///
  /// In en, this message translates to:
  /// **'No server version is recorded.'**
  String get syncConflictNoServerVersion;

  /// No description provided for @syncConflictStateOpen.
  ///
  /// In en, this message translates to:
  /// **'Open conflict'**
  String get syncConflictStateOpen;

  /// No description provided for @syncConflictStateResolved.
  ///
  /// In en, this message translates to:
  /// **'Resolved. Both versions are retained.'**
  String get syncConflictStateResolved;

  /// No description provided for @syncConflictKeepServer.
  ///
  /// In en, this message translates to:
  /// **'Keep server version'**
  String get syncConflictKeepServer;

  /// No description provided for @syncConflictApplyAuthored.
  ///
  /// In en, this message translates to:
  /// **'Apply my version'**
  String get syncConflictApplyAuthored;

  /// No description provided for @syncConflictNoGradePublish.
  ///
  /// In en, this message translates to:
  /// **'Resolving never publishes a grade. A draft stays a draft.'**
  String get syncConflictNoGradePublish;

  /// No description provided for @syncConflictConfirmTitle.
  ///
  /// In en, this message translates to:
  /// **'Resolve this conflict?'**
  String get syncConflictConfirmTitle;

  /// No description provided for @syncConflictConfirmBody.
  ///
  /// In en, this message translates to:
  /// **'Both versions stay in the record. Resolution {version} is recorded under your current authority.'**
  String syncConflictConfirmBody(int version);

  /// No description provided for @syncConflictResolved.
  ///
  /// In en, this message translates to:
  /// **'Resolution recorded. Both versions are retained.'**
  String get syncConflictResolved;

  /// No description provided for @syncConflictStale.
  ///
  /// In en, this message translates to:
  /// **'This conflict changed since you opened it. Review the latest version before resolving.'**
  String get syncConflictStale;

  /// No description provided for @syncConflictForbidden.
  ///
  /// In en, this message translates to:
  /// **'You no longer hold the authority to resolve this conflict.'**
  String get syncConflictForbidden;

  /// No description provided for @syncConflictNotFound.
  ///
  /// In en, this message translates to:
  /// **'Conflict not found.'**
  String get syncConflictNotFound;

  /// No description provided for @syncConflictNotRecorded.
  ///
  /// In en, this message translates to:
  /// **'Your choice was not recorded. Try again when the server is reachable.'**
  String get syncConflictNotRecorded;

  /// No description provided for @syncConflictHistory.
  ///
  /// In en, this message translates to:
  /// **'Resolution history'**
  String get syncConflictHistory;

  /// No description provided for @syncConflictLocalTitle.
  ///
  /// In en, this message translates to:
  /// **'Conflicts on this device'**
  String get syncConflictLocalTitle;

  /// No description provided for @syncConflictLocalEmpty.
  ///
  /// In en, this message translates to:
  /// **'No conflicts on this device.'**
  String get syncConflictLocalEmpty;

  /// No description provided for @syncConflictLocalKept.
  ///
  /// In en, this message translates to:
  /// **'Kept on this device and not sent ({table}).'**
  String syncConflictLocalKept(String table);

  /// No description provided for @syncConflictLocalNoServerId.
  ///
  /// In en, this message translates to:
  /// **'The server conflict record for this change is not yet available on this device.'**
  String get syncConflictLocalNoServerId;

  /// No description provided for @syncActionNotEnabled.
  ///
  /// In en, this message translates to:
  /// **'This action is not enabled for this release.'**
  String get syncActionNotEnabled;

  /// No description provided for @syncRepairTitle.
  ///
  /// In en, this message translates to:
  /// **'Sync repair'**
  String get syncRepairTitle;

  /// No description provided for @syncRepairUnsyncedCount.
  ///
  /// In en, this message translates to:
  /// **'{count} unsynced changes on this device'**
  String syncRepairUnsyncedCount(int count);

  /// No description provided for @syncRepairRecoveryPoint.
  ///
  /// In en, this message translates to:
  /// **'Recovery point: changes made on this device since {point} are not on the server.'**
  String syncRepairRecoveryPoint(String point);

  /// No description provided for @syncRepairRecoveryPointNone.
  ///
  /// In en, this message translates to:
  /// **'Recovery point: every change from this account has reached the server.'**
  String get syncRepairRecoveryPointNone;

  /// No description provided for @syncRepairRpoHeading.
  ///
  /// In en, this message translates to:
  /// **'What can be recovered'**
  String get syncRepairRpoHeading;

  /// No description provided for @syncRepairAttentionHeading.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get syncRepairAttentionHeading;

  /// No description provided for @syncRepairNoAttention.
  ///
  /// In en, this message translates to:
  /// **'Nothing needs attention.'**
  String get syncRepairNoAttention;

  /// No description provided for @syncRepairExport.
  ///
  /// In en, this message translates to:
  /// **'Copy details'**
  String get syncRepairExport;

  /// No description provided for @syncRepairExportDone.
  ///
  /// In en, this message translates to:
  /// **'Details copied'**
  String get syncRepairExportDone;

  /// No description provided for @syncRepairExportUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Details unavailable'**
  String get syncRepairExportUnavailable;

  /// No description provided for @syncRepairQuarantine.
  ///
  /// In en, this message translates to:
  /// **'Quarantine'**
  String get syncRepairQuarantine;

  /// No description provided for @syncRepairReset.
  ///
  /// In en, this message translates to:
  /// **'Delete failed changes'**
  String get syncRepairReset;

  /// No description provided for @syncRepairResetWarningTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete unsynced changes?'**
  String get syncRepairResetWarningTitle;

  /// No description provided for @syncRepairResetConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get syncRepairResetConfirm;

  /// No description provided for @syncRepairCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get syncRepairCancel;

  /// Logout prompt: send unsynced work now, then sign out (ADR-012 7.1, online only)
  ///
  /// In en, this message translates to:
  /// **'Sync first'**
  String get logoutSyncFirst;

  /// No description provided for @syncRepairAdvisoryFailed.
  ///
  /// In en, this message translates to:
  /// **'Nothing was deleted: the server did not acknowledge the reset.'**
  String get syncRepairAdvisoryFailed;

  /// No description provided for @syncRepairDone.
  ///
  /// In en, this message translates to:
  /// **'{count} changes deleted from this device.'**
  String syncRepairDone(int count);

  /// No description provided for @syncRepairLocked.
  ///
  /// In en, this message translates to:
  /// **'{count} changes belong to another account on this device. They stay locked and are never sent or deleted here.'**
  String syncRepairLocked(int count);

  /// No description provided for @syncNextNone.
  ///
  /// In en, this message translates to:
  /// **'Waiting to send'**
  String get syncNextNone;

  /// No description provided for @syncNextRetryWhenOnline.
  ///
  /// In en, this message translates to:
  /// **'Will retry when the server is reachable'**
  String get syncNextRetryWhenOnline;

  /// No description provided for @syncNextRetryLater.
  ///
  /// In en, this message translates to:
  /// **'Will retry shortly'**
  String get syncNextRetryLater;

  /// No description provided for @syncNextSignInAgain.
  ///
  /// In en, this message translates to:
  /// **'Sign in again to send this change'**
  String get syncNextSignInAgain;

  /// No description provided for @syncNextReviewConflict.
  ///
  /// In en, this message translates to:
  /// **'Review the conflict'**
  String get syncNextReviewConflict;

  /// No description provided for @syncNextReconcile.
  ///
  /// In en, this message translates to:
  /// **'Checking whether the server received this change'**
  String get syncNextReconcile;

  /// No description provided for @syncNextCopyThenDiscard.
  ///
  /// In en, this message translates to:
  /// **'Copy the details, then decide'**
  String get syncNextCopyThenDiscard;

  /// No description provided for @messageCustodyRetained.
  ///
  /// In en, this message translates to:
  /// **'{count} messages are saved on this device and not yet sent.'**
  String messageCustodyRetained(int count);

  /// No description provided for @messageCustodyLocked.
  ///
  /// In en, this message translates to:
  /// **'{count} messages from another account on this device are locked. They are not shown, sent or deleted.'**
  String messageCustodyLocked(int count);

  /// No description provided for @messageCustodyOpenRepair.
  ///
  /// In en, this message translates to:
  /// **'Open sync repair'**
  String get messageCustodyOpenRepair;

  /// No description provided for @payerTitle.
  ///
  /// In en, this message translates to:
  /// **'Your payment'**
  String get payerTitle;

  /// No description provided for @payerLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading your payment'**
  String get payerLoading;

  /// No description provided for @payerFeeAmount.
  ///
  /// In en, this message translates to:
  /// **'Fee amount'**
  String get payerFeeAmount;

  /// No description provided for @payerPendingLabel.
  ///
  /// In en, this message translates to:
  /// **'Reconciliation pending'**
  String get payerPendingLabel;

  /// No description provided for @payerPendingGuidance.
  ///
  /// In en, this message translates to:
  /// **'We are checking this payment. This can take a few minutes. Do not pay again.'**
  String get payerPendingGuidance;

  /// No description provided for @payerWaitingLabel.
  ///
  /// In en, this message translates to:
  /// **'Waiting for the provider'**
  String get payerWaitingLabel;

  /// No description provided for @payerWaitingGuidance.
  ///
  /// In en, this message translates to:
  /// **'This payment has been started and is waiting for the provider. Do not pay again.'**
  String get payerWaitingGuidance;

  /// No description provided for @payerFailedLabel.
  ///
  /// In en, this message translates to:
  /// **'Not completed'**
  String get payerFailedLabel;

  /// No description provided for @payerFailedGuidance.
  ///
  /// In en, this message translates to:
  /// **'The provider reported that this payment did not complete. Ask the school office before paying again.'**
  String get payerFailedGuidance;

  /// No description provided for @payerUnknownLabel.
  ///
  /// In en, this message translates to:
  /// **'Status unavailable'**
  String get payerUnknownLabel;

  /// No description provided for @payerUnknownGuidance.
  ///
  /// In en, this message translates to:
  /// **'We cannot show this status right now. Do not pay again; ask the school office.'**
  String get payerUnknownGuidance;

  /// No description provided for @payerAlternativesTitle.
  ///
  /// In en, this message translates to:
  /// **'Other ways to get help'**
  String get payerAlternativesTitle;

  /// No description provided for @payerAlternativeOffice.
  ///
  /// In en, this message translates to:
  /// **'Ask the school office about other ways to pay.'**
  String get payerAlternativeOffice;

  /// No description provided for @payerAlternativeHelp.
  ///
  /// In en, this message translates to:
  /// **'Ask a person at the school office for help. You do not need to read this screen to get help.'**
  String get payerAlternativeHelp;

  /// No description provided for @payerCheckAgain.
  ///
  /// In en, this message translates to:
  /// **'Check again'**
  String get payerCheckAgain;

  /// No description provided for @payerFinish.
  ///
  /// In en, this message translates to:
  /// **'Finish and clear this screen'**
  String get payerFinish;

  /// No description provided for @payerClearedTitle.
  ///
  /// In en, this message translates to:
  /// **'This screen is cleared'**
  String get payerClearedTitle;

  /// No description provided for @payerClearedBody.
  ///
  /// In en, this message translates to:
  /// **'Nothing about your payment is kept on this device.'**
  String get payerClearedBody;

  /// No description provided for @payerAmountUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Amount unavailable'**
  String get payerAmountUnavailable;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>[
        'am',
        'ar',
        'en',
        'fr',
        'ha',
        'sw',
        'yo'
      ].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'am':
      return AppLocalizationsAm();
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
    case 'fr':
      return AppLocalizationsFr();
    case 'ha':
      return AppLocalizationsHa();
    case 'sw':
      return AppLocalizationsSw();
    case 'yo':
      return AppLocalizationsYo();
  }

  throw FlutterError(
      'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
      'an issue with the localizations generation tool. Please file an issue '
      'on GitHub with a reproducible sample app and the gen-l10n configuration '
      'that was used.');
}
