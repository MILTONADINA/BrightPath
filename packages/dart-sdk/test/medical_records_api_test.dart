import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for MedicalRecordsApi
void main() {
  final instance = BrightpathApi().getMedicalRecordsApi();

  group(MedicalRecordsApi, () {
    // Create a medical record for a student
    //
    //Future medicalRecordsControllerCreate(CreateMedicalRecordDto createMedicalRecordDto) async
    test('test medicalRecordsControllerCreate', () async {
      // TODO
    });

    // List all medical records for the tenant
    //
    //Future medicalRecordsControllerFindAll() async
    test('test medicalRecordsControllerFindAll', () async {
      // TODO
    });

    // Get medical records for a specific student
    //
    //Future medicalRecordsControllerFindByStudent(String studentId) async
    test('test medicalRecordsControllerFindByStudent', () async {
      // TODO
    });

    // Get emergency medical info for a student
    //
    //Future medicalRecordsControllerGetEmergencyInfo(String studentId) async
    test('test medicalRecordsControllerGetEmergencyInfo', () async {
      // TODO
    });

    // Delete medical record for a student
    //
    //Future medicalRecordsControllerRemove(String studentId) async
    test('test medicalRecordsControllerRemove', () async {
      // TODO
    });

    // Update medical record for a student
    //
    //Future medicalRecordsControllerUpdate(String studentId, UpdateMedicalRecordDto updateMedicalRecordDto) async
    test('test medicalRecordsControllerUpdate', () async {
      // TODO
    });

  });
}
