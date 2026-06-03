# brightpath_api.api.SMSApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**smsControllerSendBulkSms**](SMSApi.md#smscontrollersendbulksms) | **POST** /api/v1/sms/send-bulk | Send bulk SMS messages
[**smsControllerSendSms**](SMSApi.md#smscontrollersendsms) | **POST** /api/v1/sms/send | Send an SMS message


# **smsControllerSendBulkSms**
> smsControllerSendBulkSms(sendBulkSmsDto)

Send bulk SMS messages

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSMSApi();
final SendBulkSmsDto sendBulkSmsDto = ; // SendBulkSmsDto | 

try {
    api.smsControllerSendBulkSms(sendBulkSmsDto);
} on DioException catch (e) {
    print('Exception when calling SMSApi->smsControllerSendBulkSms: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **sendBulkSmsDto** | [**SendBulkSmsDto**](SendBulkSmsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **smsControllerSendSms**
> smsControllerSendSms(sendSmsDto)

Send an SMS message

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSMSApi();
final SendSmsDto sendSmsDto = ; // SendSmsDto | 

try {
    api.smsControllerSendSms(sendSmsDto);
} on DioException catch (e) {
    print('Exception when calling SMSApi->smsControllerSendSms: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **sendSmsDto** | [**SendSmsDto**](SendSmsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

