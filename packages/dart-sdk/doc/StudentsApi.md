# brightpath_api.api.StudentsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**studentsControllerBulkImportStudents**](StudentsApi.md#studentscontrollerbulkimportstudents) | **POST** /api/v1/students/bulk | Bulk import students
[**studentsControllerCreate**](StudentsApi.md#studentscontrollercreate) | **POST** /api/v1/students | Create a new student
[**studentsControllerCreateCounselingSession**](StudentsApi.md#studentscontrollercreatecounselingsession) | **POST** /api/v1/students/counseling/sessions | Create a counseling session
[**studentsControllerFindAll**](StudentsApi.md#studentscontrollerfindall) | **GET** /api/v1/students | List all students with optional filters
[**studentsControllerFindOne**](StudentsApi.md#studentscontrollerfindone) | **GET** /api/v1/students/{id} | Get a student by ID
[**studentsControllerGetAchievements**](StudentsApi.md#studentscontrollergetachievements) | **GET** /api/v1/students/{id}/achievements | Get achievements for a student
[**studentsControllerGetByProfile**](StudentsApi.md#studentscontrollergetbyprofile) | **GET** /api/v1/students/profile/{profileId} | Get student by profile ID
[**studentsControllerGetByProfileWithEnrollments**](StudentsApi.md#studentscontrollergetbyprofilewithenrollments) | **GET** /api/v1/students/profile/{profileId}/enrollments | Get student enrollments by profile ID
[**studentsControllerGetCertificates**](StudentsApi.md#studentscontrollergetcertificates) | **GET** /api/v1/students/{id}/certificates | Get certificates for a student
[**studentsControllerGetCounselingSessions**](StudentsApi.md#studentscontrollergetcounselingsessions) | **GET** /api/v1/students/counseling/sessions | List counseling sessions
[**studentsControllerGetCoursesCount**](StudentsApi.md#studentscontrollergetcoursescount) | **GET** /api/v1/students/{id}/courses/count | Get enrolled courses count for a student
[**studentsControllerGetStats**](StudentsApi.md#studentscontrollergetstats) | **GET** /api/v1/students/stats | Get student statistics
[**studentsControllerGetStudentIdByProfile**](StudentsApi.md#studentscontrollergetstudentidbyprofile) | **GET** /api/v1/students/by-profile/{profileId}/id | Get student ID by profile ID
[**studentsControllerRemove**](StudentsApi.md#studentscontrollerremove) | **DELETE** /api/v1/students/{id} | Delete a student record
[**studentsControllerUpdate**](StudentsApi.md#studentscontrollerupdate) | **PATCH** /api/v1/students/{id} | Update a student record
[**studentsControllerUpdateStatus**](StudentsApi.md#studentscontrollerupdatestatus) | **PATCH** /api/v1/students/{id}/status | Update a student status


# **studentsControllerBulkImportStudents**
> studentsControllerBulkImportStudents()

Bulk import students

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();

try {
    api.studentsControllerBulkImportStudents();
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerBulkImportStudents: $e\n');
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

# **studentsControllerCreate**
> studentsControllerCreate(createStudentDto)

Create a new student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final CreateStudentDto createStudentDto = ; // CreateStudentDto | 

try {
    api.studentsControllerCreate(createStudentDto);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createStudentDto** | [**CreateStudentDto**](CreateStudentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **studentsControllerCreateCounselingSession**
> studentsControllerCreateCounselingSession()

Create a counseling session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();

try {
    api.studentsControllerCreateCounselingSession();
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerCreateCounselingSession: $e\n');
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

# **studentsControllerFindAll**
> studentsControllerFindAll()

List all students with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();

try {
    api.studentsControllerFindAll();
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerFindAll: $e\n');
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

# **studentsControllerFindOne**
> studentsControllerFindOne(id)

Get a student by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String id = id_example; // String | 

try {
    api.studentsControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerFindOne: $e\n');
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

# **studentsControllerGetAchievements**
> studentsControllerGetAchievements(id)

Get achievements for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String id = id_example; // String | 

try {
    api.studentsControllerGetAchievements(id);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerGetAchievements: $e\n');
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

# **studentsControllerGetByProfile**
> studentsControllerGetByProfile(profileId)

Get student by profile ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String profileId = profileId_example; // String | 

try {
    api.studentsControllerGetByProfile(profileId);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerGetByProfile: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **profileId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **studentsControllerGetByProfileWithEnrollments**
> studentsControllerGetByProfileWithEnrollments(profileId)

Get student enrollments by profile ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String profileId = profileId_example; // String | 

try {
    api.studentsControllerGetByProfileWithEnrollments(profileId);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerGetByProfileWithEnrollments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **profileId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **studentsControllerGetCertificates**
> studentsControllerGetCertificates(id)

Get certificates for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String id = id_example; // String | 

try {
    api.studentsControllerGetCertificates(id);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerGetCertificates: $e\n');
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

# **studentsControllerGetCounselingSessions**
> studentsControllerGetCounselingSessions(studentId, counselorId)

List counseling sessions

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String studentId = studentId_example; // String | 
final String counselorId = counselorId_example; // String | 

try {
    api.studentsControllerGetCounselingSessions(studentId, counselorId);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerGetCounselingSessions: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **counselorId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **studentsControllerGetCoursesCount**
> studentsControllerGetCoursesCount(id)

Get enrolled courses count for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String id = id_example; // String | 

try {
    api.studentsControllerGetCoursesCount(id);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerGetCoursesCount: $e\n');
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

# **studentsControllerGetStats**
> studentsControllerGetStats()

Get student statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();

try {
    api.studentsControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerGetStats: $e\n');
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

# **studentsControllerGetStudentIdByProfile**
> studentsControllerGetStudentIdByProfile(profileId)

Get student ID by profile ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String profileId = profileId_example; // String | 

try {
    api.studentsControllerGetStudentIdByProfile(profileId);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerGetStudentIdByProfile: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **profileId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **studentsControllerRemove**
> studentsControllerRemove(id)

Delete a student record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String id = id_example; // String | 

try {
    api.studentsControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerRemove: $e\n');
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

# **studentsControllerUpdate**
> studentsControllerUpdate(id)

Update a student record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String id = id_example; // String | 

try {
    api.studentsControllerUpdate(id);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerUpdate: $e\n');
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

# **studentsControllerUpdateStatus**
> studentsControllerUpdateStatus(id)

Update a student status

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getStudentsApi();
final String id = id_example; // String | 

try {
    api.studentsControllerUpdateStatus(id);
} on DioException catch (e) {
    print('Exception when calling StudentsApi->studentsControllerUpdateStatus: $e\n');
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

