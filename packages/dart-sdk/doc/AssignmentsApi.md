# brightpath_api.api.AssignmentsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**assignmentsControllerClose**](AssignmentsApi.md#assignmentscontrollerclose) | **PATCH** /api/v1/assignments/{id}/close | Close an assignment
[**assignmentsControllerCreate**](AssignmentsApi.md#assignmentscontrollercreate) | **POST** /api/v1/assignments | Create a new assignment
[**assignmentsControllerFindAll**](AssignmentsApi.md#assignmentscontrollerfindall) | **GET** /api/v1/assignments | List all assignments with optional filters
[**assignmentsControllerFindOne**](AssignmentsApi.md#assignmentscontrollerfindone) | **GET** /api/v1/assignments/{id} | Get a single assignment by ID
[**assignmentsControllerPublish**](AssignmentsApi.md#assignmentscontrollerpublish) | **PATCH** /api/v1/assignments/{id}/publish | Publish an assignment
[**assignmentsControllerRemove**](AssignmentsApi.md#assignmentscontrollerremove) | **DELETE** /api/v1/assignments/{id} | Delete an assignment
[**assignmentsControllerUpdate**](AssignmentsApi.md#assignmentscontrollerupdate) | **PATCH** /api/v1/assignments/{id} | Update an assignment


# **assignmentsControllerClose**
> assignmentsControllerClose(id)

Close an assignment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssignmentsApi();
final String id = id_example; // String | 

try {
    api.assignmentsControllerClose(id);
} on DioException catch (e) {
    print('Exception when calling AssignmentsApi->assignmentsControllerClose: $e\n');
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

# **assignmentsControllerCreate**
> assignmentsControllerCreate(createAssignmentDto)

Create a new assignment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssignmentsApi();
final CreateAssignmentDto createAssignmentDto = ; // CreateAssignmentDto | 

try {
    api.assignmentsControllerCreate(createAssignmentDto);
} on DioException catch (e) {
    print('Exception when calling AssignmentsApi->assignmentsControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAssignmentDto** | [**CreateAssignmentDto**](CreateAssignmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assignmentsControllerFindAll**
> assignmentsControllerFindAll(courseId, classId, termId, status)

List all assignments with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssignmentsApi();
final String courseId = courseId_example; // String | 
final String classId = classId_example; // String | 
final String termId = termId_example; // String | 
final String status = status_example; // String | 

try {
    api.assignmentsControllerFindAll(courseId, classId, termId, status);
} on DioException catch (e) {
    print('Exception when calling AssignmentsApi->assignmentsControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **courseId** | **String**|  | 
 **classId** | **String**|  | 
 **termId** | **String**|  | 
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assignmentsControllerFindOne**
> assignmentsControllerFindOne(id)

Get a single assignment by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssignmentsApi();
final String id = id_example; // String | 

try {
    api.assignmentsControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling AssignmentsApi->assignmentsControllerFindOne: $e\n');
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

# **assignmentsControllerPublish**
> assignmentsControllerPublish(id)

Publish an assignment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssignmentsApi();
final String id = id_example; // String | 

try {
    api.assignmentsControllerPublish(id);
} on DioException catch (e) {
    print('Exception when calling AssignmentsApi->assignmentsControllerPublish: $e\n');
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

# **assignmentsControllerRemove**
> assignmentsControllerRemove(id)

Delete an assignment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssignmentsApi();
final String id = id_example; // String | 

try {
    api.assignmentsControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling AssignmentsApi->assignmentsControllerRemove: $e\n');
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

# **assignmentsControllerUpdate**
> assignmentsControllerUpdate(id, updateAssignmentDto)

Update an assignment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssignmentsApi();
final String id = id_example; // String | 
final UpdateAssignmentDto updateAssignmentDto = ; // UpdateAssignmentDto | 

try {
    api.assignmentsControllerUpdate(id, updateAssignmentDto);
} on DioException catch (e) {
    print('Exception when calling AssignmentsApi->assignmentsControllerUpdate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateAssignmentDto** | [**UpdateAssignmentDto**](UpdateAssignmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

