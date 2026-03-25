import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for StaffLeaveApi
void main() {
  final instance = BrightpathApi().getStaffLeaveApi();

  group(StaffLeaveApi, () {
    // Approve a leave request
    //
    //Future leaveControllerApprove(String id) async
    test('test leaveControllerApprove', () async {
      // TODO
    });

    // Cancel a leave request
    //
    //Future leaveControllerCancel(String id) async
    test('test leaveControllerCancel', () async {
      // TODO
    });

    // Create a leave request
    //
    //Future leaveControllerCreateRequest(CreateLeaveRequestDto createLeaveRequestDto) async
    test('test leaveControllerCreateRequest', () async {
      // TODO
    });

    // List all leave requests
    //
    //Future leaveControllerFindAll(String status) async
    test('test leaveControllerFindAll', () async {
      // TODO
    });

    // Get leave requests for a staff member
    //
    //Future leaveControllerFindByStaff(String staffId) async
    test('test leaveControllerFindByStaff', () async {
      // TODO
    });

    // Get leave balance for a staff member
    //
    //Future leaveControllerGetBalance(String staffId) async
    test('test leaveControllerGetBalance', () async {
      // TODO
    });

    // Reject a leave request
    //
    //Future leaveControllerReject(String id) async
    test('test leaveControllerReject', () async {
      // TODO
    });

  });
}
