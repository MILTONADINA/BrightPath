import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for SMSApi
void main() {
  final instance = BrightpathApi().getSMSApi();

  group(SMSApi, () {
    // Send bulk SMS messages
    //
    //Future smsControllerSendBulkSms(SendBulkSmsDto sendBulkSmsDto) async
    test('test smsControllerSendBulkSms', () async {
      // TODO
    });

    // Send an SMS message
    //
    //Future smsControllerSendSms(SendSmsDto sendSmsDto) async
    test('test smsControllerSendSms', () async {
      // TODO
    });

  });
}
