# brightpath_api.api.StaffApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**staffControllerAssignSubject**](StaffApi.md#staffcontrollerassignsubject) | **POST** /api/v1/staff/assignments | Assign a subject to a staff member
[**staffControllerCreate**](StaffApi.md#staffcontrollercreate) | **POST** /api/v1/staff | Create a new staff member
[**staffControllerFindAll**](StaffApi.md#staffcontrollerfindall) | **GET** /api/v1/staff | List all staff members with optional filters
[**staffControllerFindOne**](StaffApi.md#staffcontrollerfindone) | **GET** /api/v1/staff/{id} | Get a staff member by ID
[**staffControllerGetAssignments**](StaffApi.md#staffcontrollergetassignments) | **GET** /api/v1/staff/{id}/assignments | Get all subject assignments for a staff member
[**staffControllerGetStats**](StaffApi.md#staffcontrollergetstats) | **GET** /api/v1/staff/stats | Get staff statistics
[**staffControllerRemove**](StaffApi.md#staffcontrollerremove) | **DELETE** /api/v1/staff/{id} | Delete a staff member
[**staffControllerRemoveAssignment**](StaffApi.md#staffcontrollerremoveassignment) | **DELETE** /api/v1/staff/assignments/{id} | Remove a subject assignment
[**staffControllerUpdate**](StaffApi.md#staffcontrollerupdate) | **PATCH** /api/v1/staff/{id} | Update a staff member


# **staffControllerAssignSubject**
> staffControllerAssignSubject()

Assign a subject to a staff member

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();

try {
    api.staffControllerAssignSubject();
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerAssignSubject: $e\n');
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

# **staffControllerCreate**
> staffControllerCreate(createStaffDto)

Create a new staff member

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();
final CreateStaffDto createStaffDto = ; // CreateStaffDto | 

try {
    api.staffControllerCreate(createStaffDto);
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createStaffDto** | [**CreateStaffDto**](CreateStaffDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **staffControllerFindAll**
> staffControllerFindAll()

List all staff members with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();

try {
    api.staffControllerFindAll();
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerFindAll: $e\n');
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

# **staffControllerFindOne**
> staffControllerFindOne(id)

Get a staff member by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();
final String id = id_example; // String | 

try {
    api.staffControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerFindOne: $e\n');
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

# **staffControllerGetAssignments**
> staffControllerGetAssignments(id, academicYearId)

Get all subject assignments for a staff member

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();
final String id = id_example; // String | 
final String academicYearId = academicYearId_example; // String | 

try {
    api.staffControllerGetAssignments(id, academicYearId);
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerGetAssignments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **academicYearId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **staffControllerGetStats**
> staffControllerGetStats()

Get staff statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();

try {
    api.staffControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerGetStats: $e\n');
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

# **staffControllerRemove**
> staffControllerRemove(id)

Delete a staff member

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();
final String id = id_example; // String | 

try {
    api.staffControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerRemove: $e\n');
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

# **staffControllerRemoveAssignment**
> staffControllerRemoveAssignment(id)

Remove a subject assignment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();
final String id = id_example; // String | 

try {
    api.staffControllerRemoveAssignment(id);
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerRemoveAssignment: $e\n');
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

# **staffControllerUpdate**
> staffControllerUpdate(id)

Update a staff member

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStaffApi();
final String id = id_example; // String | 

try {
    api.staffControllerUpdate(id);
} on DioException catch (e) {
    print('Exception when calling StaffApi->staffControllerUpdate: $e\n');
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

