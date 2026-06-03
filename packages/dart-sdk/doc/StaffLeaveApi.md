# brightpath_api.api.StaffLeaveApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**leaveControllerApprove**](StaffLeaveApi.md#leavecontrollerapprove) | **POST** /api/v1/staff/leave/requests/{id}/approve | Approve a leave request
[**leaveControllerCancel**](StaffLeaveApi.md#leavecontrollercancel) | **POST** /api/v1/staff/leave/requests/{id}/cancel | Cancel a leave request
[**leaveControllerCreateRequest**](StaffLeaveApi.md#leavecontrollercreaterequest) | **POST** /api/v1/staff/leave/requests | Create a leave request
[**leaveControllerFindAll**](StaffLeaveApi.md#leavecontrollerfindall) | **GET** /api/v1/staff/leave/requests | List all leave requests
[**leaveControllerFindByStaff**](StaffLeaveApi.md#leavecontrollerfindbystaff) | **GET** /api/v1/staff/leave/requests/staff/{staffId} | Get leave requests for a staff member
[**leaveControllerGetBalance**](StaffLeaveApi.md#leavecontrollergetbalance) | **GET** /api/v1/staff/leave/balance/{staffId} | Get leave balance for a staff member
[**leaveControllerReject**](StaffLeaveApi.md#leavecontrollerreject) | **POST** /api/v1/staff/leave/requests/{id}/reject | Reject a leave request


# **leaveControllerApprove**
> leaveControllerApprove(id)

Approve a leave request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffLeaveApi();
final String id = id_example; // String | 

try {
    api.leaveControllerApprove(id);
} on DioException catch (e) {
    print('Exception when calling StaffLeaveApi->leaveControllerApprove: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **leaveControllerCancel**
> leaveControllerCancel(id)

Cancel a leave request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffLeaveApi();
final String id = id_example; // String | 

try {
    api.leaveControllerCancel(id);
} on DioException catch (e) {
    print('Exception when calling StaffLeaveApi->leaveControllerCancel: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **leaveControllerCreateRequest**
> leaveControllerCreateRequest(createLeaveRequestDto)

Create a leave request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffLeaveApi();
final CreateLeaveRequestDto createLeaveRequestDto = ; // CreateLeaveRequestDto | 

try {
    api.leaveControllerCreateRequest(createLeaveRequestDto);
} on DioException catch (e) {
    print('Exception when calling StaffLeaveApi->leaveControllerCreateRequest: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createLeaveRequestDto** | [**CreateLeaveRequestDto**](CreateLeaveRequestDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **leaveControllerFindAll**
> leaveControllerFindAll(status)

List all leave requests

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffLeaveApi();
final String status = status_example; // String | 

try {
    api.leaveControllerFindAll(status);
} on DioException catch (e) {
    print('Exception when calling StaffLeaveApi->leaveControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **leaveControllerFindByStaff**
> leaveControllerFindByStaff(staffId)

Get leave requests for a staff member

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffLeaveApi();
final String staffId = staffId_example; // String | 

try {
    api.leaveControllerFindByStaff(staffId);
} on DioException catch (e) {
    print('Exception when calling StaffLeaveApi->leaveControllerFindByStaff: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **staffId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **leaveControllerGetBalance**
> leaveControllerGetBalance(staffId)

Get leave balance for a staff member

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffLeaveApi();
final String staffId = staffId_example; // String | 

try {
    api.leaveControllerGetBalance(staffId);
} on DioException catch (e) {
    print('Exception when calling StaffLeaveApi->leaveControllerGetBalance: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **staffId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **leaveControllerReject**
> leaveControllerReject(id)

Reject a leave request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffLeaveApi();
final String id = id_example; // String | 

try {
    api.leaveControllerReject(id);
} on DioException catch (e) {
    print('Exception when calling StaffLeaveApi->leaveControllerReject: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

