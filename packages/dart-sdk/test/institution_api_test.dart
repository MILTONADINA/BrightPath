import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for InstitutionApi
void main() {
  final instance = BrightpathApi().getInstitutionApi();

  group(InstitutionApi, () {
    // Appoint a prefect
    //
    //Future institutionControllerAppointPrefect(AppointPrefectDto appointPrefectDto) async
    test('test institutionControllerAppointPrefect', () async {
      // TODO
    });

    // Assign a prefect duty
    //
    //Future institutionControllerAssignPrefectDuty(AssignPrefectDutyDto assignPrefectDutyDto) async
    test('test institutionControllerAssignPrefectDuty', () async {
      // TODO
    });

    // Create a career exploration activity
    //
    //Future institutionControllerCreateCareerActivity(CreateCareerActivityDto createCareerActivityDto) async
    test('test institutionControllerCreateCareerActivity', () async {
      // TODO
    });

    // Create a career assessment
    //
    //Future institutionControllerCreateCareerAssessment(CreateCareerAssessmentDto createCareerAssessmentDto) async
    test('test institutionControllerCreateCareerAssessment', () async {
      // TODO
    });

    // Create a club
    //
    //Future institutionControllerCreateClub(CreateClubDto createClubDto) async
    test('test institutionControllerCreateClub', () async {
      // TODO
    });

    // Create a daily activity report
    //
    //Future institutionControllerCreateDailyActivityReport(CreateDailyReportDto createDailyReportDto) async
    test('test institutionControllerCreateDailyActivityReport', () async {
      // TODO
    });

    // Create a JSS practical assessment
    //
    //Future institutionControllerCreateJSSAssessment(CreatePracticalAssessmentDto createPracticalAssessmentDto) async
    test('test institutionControllerCreateJSSAssessment', () async {
      // TODO
    });

    // Create a pre-primary activity assessment
    //
    //Future institutionControllerCreatePrePrimaryAssessment(CreateActivityAssessmentDto createActivityAssessmentDto) async
    test('test institutionControllerCreatePrePrimaryAssessment', () async {
      // TODO
    });

    // Create a subject combination
    //
    //Future institutionControllerCreateSubjectCombination(CreateSubjectCombinationDto createSubjectCombinationDto) async
    test('test institutionControllerCreateSubjectCombination', () async {
      // TODO
    });

    // Create a university application
    //
    //Future institutionControllerCreateUniversityApplication(CreateUniversityApplicationDto createUniversityApplicationDto) async
    test('test institutionControllerCreateUniversityApplication', () async {
      // TODO
    });

    // Delete a club
    //
    //Future institutionControllerDeleteClub(String id) async
    test('test institutionControllerDeleteClub', () async {
      // TODO
    });

    // Get active pre-primary students
    //
    //Future institutionControllerGetActivePrePrimaryStudents() async
    test('test institutionControllerGetActivePrePrimaryStudents', () async {
      // TODO
    });

    // List career exploration activities
    //
    //Future institutionControllerGetCareerActivities(String category) async
    test('test institutionControllerGetCareerActivities', () async {
      // TODO
    });

    // Get career assessments for a student
    //
    //Future institutionControllerGetCareerAssessments(String studentId) async
    test('test institutionControllerGetCareerAssessments', () async {
      // TODO
    });

    // Get career interests
    //
    //Future institutionControllerGetCareerInterests(String studentId) async
    test('test institutionControllerGetCareerInterests', () async {
      // TODO
    });

    // Get milestone progress for a student
    //
    //Future institutionControllerGetChildMilestoneProgress(String studentId) async
    test('test institutionControllerGetChildMilestoneProgress', () async {
      // TODO
    });

    // Get club memberships
    //
    //Future institutionControllerGetClubMemberships(String clubId, String studentId) async
    test('test institutionControllerGetClubMemberships', () async {
      // TODO
    });

    // Get daily activity reports
    //
    //Future institutionControllerGetDailyActivityReports(String studentId, String date) async
    test('test institutionControllerGetDailyActivityReports', () async {
      // TODO
    });

    // Get developmental milestones
    //
    //Future institutionControllerGetDevelopmentalMilestones(String domain) async
    test('test institutionControllerGetDevelopmentalMilestones', () async {
      // TODO
    });

    // Get feeding logs for a student
    //
    //Future institutionControllerGetFeedingLogs(String studentId) async
    test('test institutionControllerGetFeedingLogs', () async {
      // TODO
    });

    // Get form rankings
    //
    //Future institutionControllerGetFormRankings(String academicYearId, num term, num form, String stream) async
    test('test institutionControllerGetFormRankings', () async {
      // TODO
    });

    // Get form streams
    //
    //Future institutionControllerGetFormStreams() async
    test('test institutionControllerGetFormStreams', () async {
      // TODO
    });

    // List JSS practical assessments
    //
    //Future institutionControllerGetJSSAssessments(String subject) async
    test('test institutionControllerGetJSSAssessments', () async {
      // TODO
    });

    // Get JSS practical scores
    //
    //Future institutionControllerGetJSSScores(String assessmentId, String studentId) async
    test('test institutionControllerGetJSSScores', () async {
      // TODO
    });

    // Get KCPE preparation modules
    //
    //Future institutionControllerGetKCPEModules(String subject) async
    test('test institutionControllerGetKCPEModules', () async {
      // TODO
    });

    // Get KCPE progress for a student
    //
    //Future institutionControllerGetKCPEProgress(String studentId) async
    test('test institutionControllerGetKCPEProgress', () async {
      // TODO
    });

    // Get KCPE statistics
    //
    //Future institutionControllerGetKCPEStats() async
    test('test institutionControllerGetKCPEStats', () async {
      // TODO
    });

    // List pre-primary activity assessments
    //
    //Future institutionControllerGetPrePrimaryAssessments(String studentId) async
    test('test institutionControllerGetPrePrimaryAssessments', () async {
      // TODO
    });

    // Get pre-primary assessment statistics
    //
    //Future institutionControllerGetPrePrimaryStats() async
    test('test institutionControllerGetPrePrimaryStats', () async {
      // TODO
    });

    // Get prefect board
    //
    //Future institutionControllerGetPrefectBoard() async
    test('test institutionControllerGetPrefectBoard', () async {
      // TODO
    });

    // Get prefect duty roster
    //
    //Future institutionControllerGetPrefectDutyRoster() async
    test('test institutionControllerGetPrefectDutyRoster', () async {
      // TODO
    });

    // Get reading levels
    //
    //Future institutionControllerGetReadingLevels(String classId) async
    test('test institutionControllerGetReadingLevels', () async {
      // TODO
    });

    // List student clubs
    //
    //Future institutionControllerGetStudentClubs(String category) async
    test('test institutionControllerGetStudentClubs', () async {
      // TODO
    });

    // Get student subject registrations
    //
    //Future institutionControllerGetStudentSubjectRegistrations(String studentId) async
    test('test institutionControllerGetStudentSubjectRegistrations', () async {
      // TODO
    });

    // Get subject combinations
    //
    //Future institutionControllerGetSubjectCombinations() async
    test('test institutionControllerGetSubjectCombinations', () async {
      // TODO
    });

    // Get JSS subject pathways
    //
    //Future institutionControllerGetSubjectPathways() async
    test('test institutionControllerGetSubjectPathways', () async {
      // TODO
    });

    // Get toilet training logs for a student
    //
    //Future institutionControllerGetToiletTrainingLogs(String studentId, String startDate, String endDate) async
    test('test institutionControllerGetToiletTrainingLogs', () async {
      // TODO
    });

    // List university applications
    //
    //Future institutionControllerGetUniversityApplications(String studentId, String status) async
    test('test institutionControllerGetUniversityApplications', () async {
      // TODO
    });

    // Join a club
    //
    //Future institutionControllerJoinClub(JoinClubDto joinClubDto) async
    test('test institutionControllerJoinClub', () async {
      // TODO
    });

    // Leave a club
    //
    //Future institutionControllerLeaveClub(LeaveClubDto leaveClubDto) async
    test('test institutionControllerLeaveClub', () async {
      // TODO
    });

    // Record a career interest
    //
    //Future institutionControllerRecordCareerInterest(RecordCareerInterestDto recordCareerInterestDto) async
    test('test institutionControllerRecordCareerInterest', () async {
      // TODO
    });

    // Record a feeding log
    //
    //Future institutionControllerRecordFeedingLog(RecordFeedingLogDto recordFeedingLogDto) async
    test('test institutionControllerRecordFeedingLog', () async {
      // TODO
    });

    // Record a JSS practical score
    //
    //Future institutionControllerRecordJSSScore(RecordPracticalScoreDto recordPracticalScoreDto) async
    test('test institutionControllerRecordJSSScore', () async {
      // TODO
    });

    // Record milestone progress
    //
    //Future institutionControllerRecordMilestoneProgress(RecordMilestoneProgressDto recordMilestoneProgressDto) async
    test('test institutionControllerRecordMilestoneProgress', () async {
      // TODO
    });

    // Record a nap log
    //
    //Future institutionControllerRecordNapLog(RecordNapLogDto recordNapLogDto) async
    test('test institutionControllerRecordNapLog', () async {
      // TODO
    });

    // Record a reading assessment
    //
    //Future institutionControllerRecordReadingAssessment(RecordReadingAssessmentDto recordReadingAssessmentDto) async
    test('test institutionControllerRecordReadingAssessment', () async {
      // TODO
    });

    // Record a toilet training log
    //
    //Future institutionControllerRecordToiletTrainingLog(RecordToiletLogDto recordToiletLogDto) async
    test('test institutionControllerRecordToiletTrainingLog', () async {
      // TODO
    });

    // Register for a subject combination
    //
    //Future institutionControllerRegisterSubjectCombination(RegisterSubjectCombinationDto registerSubjectCombinationDto) async
    test('test institutionControllerRegisterSubjectCombination', () async {
      // TODO
    });

    // Remove a prefect
    //
    //Future institutionControllerRemovePrefect(String id) async
    test('test institutionControllerRemovePrefect', () async {
      // TODO
    });

    // Update a club
    //
    //Future institutionControllerUpdateClub(String id, UpdateClubDto updateClubDto) async
    test('test institutionControllerUpdateClub', () async {
      // TODO
    });

    // Update KCPE progress
    //
    //Future institutionControllerUpdateKCPEProgress(UpdateKCPEProgressDto updateKCPEProgressDto) async
    test('test institutionControllerUpdateKCPEProgress', () async {
      // TODO
    });

    // Update a university application
    //
    //Future institutionControllerUpdateUniversityApplication(String id, UpdateUniversityApplicationDto updateUniversityApplicationDto) async
    test('test institutionControllerUpdateUniversityApplication', () async {
      // TODO
    });

    // Withdraw from a subject combination
    //
    //Future institutionControllerWithdrawSubjectCombination(WithdrawSubjectCombinationDto withdrawSubjectCombinationDto) async
    test('test institutionControllerWithdrawSubjectCombination', () async {
      // TODO
    });

  });
}
