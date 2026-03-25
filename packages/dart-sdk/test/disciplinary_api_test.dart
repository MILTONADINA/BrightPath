import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for DisciplinaryApi
void main() {
  final instance = BrightpathApi().getDisciplinaryApi();

  group(DisciplinaryApi, () {
    // Mark a discipline action as complete
    //
    //Future disciplinaryControllerCompleteAction(String id, CompleteActionDto completeActionDto) async
    test('test disciplinaryControllerCompleteAction', () async {
      // TODO
    });

    // Complete a sanction
    //
    //Future disciplinaryControllerCompleteSanction(String id, CompleteSanctionDto completeSanctionDto) async
    test('test disciplinaryControllerCompleteSanction', () async {
      // TODO
    });

    // Create a discipline action
    //
    //Future disciplinaryControllerCreateAction(CreateActionDto createActionDto) async
    test('test disciplinaryControllerCreateAction', () async {
      // TODO
    });

    // Create a counseling session
    //
    //Future disciplinaryControllerCreateCounselingSession(CreateCounselingSessionDto createCounselingSessionDto) async
    test('test disciplinaryControllerCreateCounselingSession', () async {
      // TODO
    });

    // Create a behavior incident
    //
    //Future disciplinaryControllerCreateIncident(CreateIncidentDto createIncidentDto) async
    test('test disciplinaryControllerCreateIncident', () async {
      // TODO
    });

    // Create a sanction
    //
    //Future disciplinaryControllerCreateSanction(CreateSanctionDto createSanctionDto) async
    test('test disciplinaryControllerCreateSanction', () async {
      // TODO
    });

    // Delete an incident
    //
    //Future disciplinaryControllerDeleteIncident(String id) async
    test('test disciplinaryControllerDeleteIncident', () async {
      // TODO
    });

    // List all incidents
    //
    //Future disciplinaryControllerFindAllIncidents(String studentId, String severity, String status, String incidentType, String fromDate, String toDate) async
    test('test disciplinaryControllerFindAllIncidents', () async {
      // TODO
    });

    // List counseling sessions
    //
    //Future disciplinaryControllerFindCounselingSessions(String studentId, String counselorId, String type, String fromDate, String toDate) async
    test('test disciplinaryControllerFindCounselingSessions', () async {
      // TODO
    });

    // List disciplinary hearings
    //
    //Future disciplinaryControllerFindHearings(String incidentId, String studentId, String status, String upcoming) async
    test('test disciplinaryControllerFindHearings', () async {
      // TODO
    });

    // Get incident by ID
    //
    //Future disciplinaryControllerFindIncident(String id) async
    test('test disciplinaryControllerFindIncident', () async {
      // TODO
    });

    // List sanctions
    //
    //Future disciplinaryControllerFindSanctions(String studentId, String incidentId, String type, String status, String active) async
    test('test disciplinaryControllerFindSanctions', () async {
      // TODO
    });

    // Get disciplinary statistics
    //
    //Future disciplinaryControllerGetStats(String fromDate, String toDate) async
    test('test disciplinaryControllerGetStats', () async {
      // TODO
    });

    // Get student behavior summary
    //
    //Future disciplinaryControllerGetStudentBehaviorSummary(String studentId) async
    test('test disciplinaryControllerGetStudentBehaviorSummary', () async {
      // TODO
    });

    // Record hearing outcome
    //
    //Future disciplinaryControllerRecordHearingOutcome(String id, RecordHearingOutcomeDto recordHearingOutcomeDto) async
    test('test disciplinaryControllerRecordHearingOutcome', () async {
      // TODO
    });

    // Schedule a disciplinary hearing
    //
    //Future disciplinaryControllerScheduleHearing(CreateHearingDto createHearingDto) async
    test('test disciplinaryControllerScheduleHearing', () async {
      // TODO
    });

    // Update a discipline action
    //
    //Future disciplinaryControllerUpdateAction(String id, UpdateActionDto updateActionDto) async
    test('test disciplinaryControllerUpdateAction', () async {
      // TODO
    });

    // Update a counseling session
    //
    //Future disciplinaryControllerUpdateCounselingSession(String id, UpdateCounselingSessionDto updateCounselingSessionDto) async
    test('test disciplinaryControllerUpdateCounselingSession', () async {
      // TODO
    });

    // Update a hearing
    //
    //Future disciplinaryControllerUpdateHearing(String id, UpdateHearingDto updateHearingDto) async
    test('test disciplinaryControllerUpdateHearing', () async {
      // TODO
    });

    // Update an incident
    //
    //Future disciplinaryControllerUpdateIncident(String id, UpdateIncidentDto updateIncidentDto) async
    test('test disciplinaryControllerUpdateIncident', () async {
      // TODO
    });

    // Update a sanction
    //
    //Future disciplinaryControllerUpdateSanction(String id, UpdateSanctionDto updateSanctionDto) async
    test('test disciplinaryControllerUpdateSanction', () async {
      // TODO
    });

  });
}
