import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for ITSupportApi
void main() {
  final instance = BrightpathApi().getITSupportApi();

  group(ITSupportApi, () {
    // Create an IT support ticket
    //
    //Future itSupportControllerCreateTicket() async
    test('test itSupportControllerCreateTicket', () async {
      // TODO
    });

    // List managed devices
    //
    //Future itSupportControllerFindDevices() async
    test('test itSupportControllerFindDevices', () async {
      // TODO
    });

    // List IT support tickets
    //
    //Future itSupportControllerFindTickets(String limit) async
    test('test itSupportControllerFindTickets', () async {
      // TODO
    });

    // Get IT support statistics
    //
    //Future itSupportControllerGetStats() async
    test('test itSupportControllerGetStats', () async {
      // TODO
    });

    // Update ticket status
    //
    //Future itSupportControllerUpdateTicketStatus(String ticketId) async
    test('test itSupportControllerUpdateTicketStatus', () async {
      // TODO
    });

  });
}
