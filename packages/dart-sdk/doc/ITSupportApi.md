# brightpath_api.api.ITSupportApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**itSupportControllerCreateTicket**](ITSupportApi.md#itsupportcontrollercreateticket) | **POST** /api/v1/it-support/tickets | Create an IT support ticket
[**itSupportControllerFindDevices**](ITSupportApi.md#itsupportcontrollerfinddevices) | **GET** /api/v1/it-support/devices | List managed devices
[**itSupportControllerFindTickets**](ITSupportApi.md#itsupportcontrollerfindtickets) | **GET** /api/v1/it-support/tickets | List IT support tickets
[**itSupportControllerGetStats**](ITSupportApi.md#itsupportcontrollergetstats) | **GET** /api/v1/it-support/stats | Get IT support statistics
[**itSupportControllerUpdateTicketStatus**](ITSupportApi.md#itsupportcontrollerupdateticketstatus) | **PATCH** /api/v1/it-support/tickets/{ticketId} | Update ticket status


# **itSupportControllerCreateTicket**
> itSupportControllerCreateTicket()

Create an IT support ticket

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getITSupportApi();

try {
    api.itSupportControllerCreateTicket();
} on DioException catch (e) {
    print('Exception when calling ITSupportApi->itSupportControllerCreateTicket: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **itSupportControllerFindDevices**
> itSupportControllerFindDevices()

List managed devices

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getITSupportApi();

try {
    api.itSupportControllerFindDevices();
} on DioException catch (e) {
    print('Exception when calling ITSupportApi->itSupportControllerFindDevices: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **itSupportControllerFindTickets**
> itSupportControllerFindTickets(limit)

List IT support tickets

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getITSupportApi();
final String limit = limit_example; // String | 

try {
    api.itSupportControllerFindTickets(limit);
} on DioException catch (e) {
    print('Exception when calling ITSupportApi->itSupportControllerFindTickets: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **itSupportControllerGetStats**
> itSupportControllerGetStats()

Get IT support statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getITSupportApi();

try {
    api.itSupportControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling ITSupportApi->itSupportControllerGetStats: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **itSupportControllerUpdateTicketStatus**
> itSupportControllerUpdateTicketStatus(ticketId)

Update ticket status

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getITSupportApi();
final String ticketId = ticketId_example; // String | 

try {
    api.itSupportControllerUpdateTicketStatus(ticketId);
} on DioException catch (e) {
    print('Exception when calling ITSupportApi->itSupportControllerUpdateTicketStatus: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **ticketId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

