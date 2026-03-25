# brightpath_api.api.SubjectsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**subjectsControllerCreate**](SubjectsApi.md#subjectscontrollercreate) | **POST** /api/v1/academic/subjects | Create a subject
[**subjectsControllerEnrollStudent**](SubjectsApi.md#subjectscontrollerenrollstudent) | **POST** /api/v1/academic/subjects/enrollments | Enroll a student in a course
[**subjectsControllerFindAll**](SubjectsApi.md#subjectscontrollerfindall) | **GET** /api/v1/academic/subjects | List all subjects
[**subjectsControllerFindOne**](SubjectsApi.md#subjectscontrollerfindone) | **GET** /api/v1/academic/subjects/{id} | Get a single subject by ID
[**subjectsControllerGetStudentEnrollments**](SubjectsApi.md#subjectscontrollergetstudentenrollments) | **GET** /api/v1/academic/subjects/enrollments/student/{studentId} | Get student course enrollments
[**subjectsControllerRemove**](SubjectsApi.md#subjectscontrollerremove) | **DELETE** /api/v1/academic/subjects/{id} | Delete a subject
[**subjectsControllerUpdate**](SubjectsApi.md#subjectscontrollerupdate) | **PATCH** /api/v1/academic/subjects/{id} | Update a subject
[**subjectsControllerWithdrawStudent**](SubjectsApi.md#subjectscontrollerwithdrawstudent) | **DELETE** /api/v1/academic/subjects/enrollments/{enrollmentId} | Remove a student from a course


# **subjectsControllerCreate**
> subjectsControllerCreate()

Create a subject

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSubjectsApi();

try {
    api.subjectsControllerCreate();
} on DioException catch (e) {
    print('Exception when calling SubjectsApi->subjectsControllerCreate: $e\n');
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

# **subjectsControllerEnrollStudent**
> subjectsControllerEnrollStudent()

Enroll a student in a course

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSubjectsApi();

try {
    api.subjectsControllerEnrollStudent();
} on DioException catch (e) {
    print('Exception when calling SubjectsApi->subjectsControllerEnrollStudent: $e\n');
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

# **subjectsControllerFindAll**
> subjectsControllerFindAll()

List all subjects

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSubjectsApi();

try {
    api.subjectsControllerFindAll();
} on DioException catch (e) {
    print('Exception when calling SubjectsApi->subjectsControllerFindAll: $e\n');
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

# **subjectsControllerFindOne**
> subjectsControllerFindOne(id)

Get a single subject by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSubjectsApi();
final String id = id_example; // String | 

try {
    api.subjectsControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling SubjectsApi->subjectsControllerFindOne: $e\n');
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

# **subjectsControllerGetStudentEnrollments**
> subjectsControllerGetStudentEnrollments(studentId)

Get student course enrollments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSubjectsApi();
final String studentId = studentId_example; // String | 

try {
    api.subjectsControllerGetStudentEnrollments(studentId);
} on DioException catch (e) {
    print('Exception when calling SubjectsApi->subjectsControllerGetStudentEnrollments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **subjectsControllerRemove**
> subjectsControllerRemove(id)

Delete a subject

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSubjectsApi();
final String id = id_example; // String | 

try {
    api.subjectsControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling SubjectsApi->subjectsControllerRemove: $e\n');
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

# **subjectsControllerUpdate**
> subjectsControllerUpdate(id)

Update a subject

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSubjectsApi();
final String id = id_example; // String | 

try {
    api.subjectsControllerUpdate(id);
} on DioException catch (e) {
    print('Exception when calling SubjectsApi->subjectsControllerUpdate: $e\n');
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

# **subjectsControllerWithdrawStudent**
> subjectsControllerWithdrawStudent(enrollmentId)

Remove a student from a course

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSubjectsApi();
final String enrollmentId = enrollmentId_example; // String | 

try {
    api.subjectsControllerWithdrawStudent(enrollmentId);
} on DioException catch (e) {
    print('Exception when calling SubjectsApi->subjectsControllerWithdrawStudent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **enrollmentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

