# brightpath_api.api.EnrollmentsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**enrollmentsControllerBatchPromote**](EnrollmentsApi.md#enrollmentscontrollerbatchpromote) | **POST** /api/v1/enrollments/batch-promote | Batch promote specific enrollments
[**enrollmentsControllerBatchWithdraw**](EnrollmentsApi.md#enrollmentscontrollerbatchwithdraw) | **POST** /api/v1/enrollments/batch-withdraw | Batch withdraw enrollments
[**enrollmentsControllerBulkEnroll**](EnrollmentsApi.md#enrollmentscontrollerbulkenroll) | **POST** /api/v1/enrollments/bulk | Bulk enroll students
[**enrollmentsControllerBulkEnrollStudents**](EnrollmentsApi.md#enrollmentscontrollerbulkenrollstudents) | **POST** /api/v1/enrollments/bulk-students | Bulk enroll multiple students into a class
[**enrollmentsControllerCheckExisting**](EnrollmentsApi.md#enrollmentscontrollercheckexisting) | **GET** /api/v1/enrollments/check | Check if an enrollment already exists
[**enrollmentsControllerComplete**](EnrollmentsApi.md#enrollmentscontrollercomplete) | **POST** /api/v1/enrollments/{id}/complete | Mark an enrollment as complete
[**enrollmentsControllerCreate**](EnrollmentsApi.md#enrollmentscontrollercreate) | **POST** /api/v1/enrollments | Create a new enrollment
[**enrollmentsControllerDelete**](EnrollmentsApi.md#enrollmentscontrollerdelete) | **DELETE** /api/v1/enrollments/{id} | Delete an enrollment
[**enrollmentsControllerFindAll**](EnrollmentsApi.md#enrollmentscontrollerfindall) | **GET** /api/v1/enrollments | List all enrollments with optional filters
[**enrollmentsControllerFindByClass**](EnrollmentsApi.md#enrollmentscontrollerfindbyclass) | **GET** /api/v1/enrollments/class/{classSectionId} | Get enrollments for a class section
[**enrollmentsControllerFindByClassDetailed**](EnrollmentsApi.md#enrollmentscontrollerfindbyclassdetailed) | **GET** /api/v1/enrollments/class/{classSectionId}/detailed | Get detailed enrollments for a class section
[**enrollmentsControllerFindByStudent**](EnrollmentsApi.md#enrollmentscontrollerfindbystudent) | **GET** /api/v1/enrollments/student/{studentId} | Get enrollments for a student
[**enrollmentsControllerFindByStudentDetailed**](EnrollmentsApi.md#enrollmentscontrollerfindbystudentdetailed) | **GET** /api/v1/enrollments/student/{studentId}/detailed | Get detailed enrollments for a student
[**enrollmentsControllerFindOne**](EnrollmentsApi.md#enrollmentscontrollerfindone) | **GET** /api/v1/enrollments/{id} | Get a single enrollment by ID
[**enrollmentsControllerGetActiveCount**](EnrollmentsApi.md#enrollmentscontrollergetactivecount) | **GET** /api/v1/enrollments/class/{classSectionId}/count | Get active enrollment count for a class section
[**enrollmentsControllerGetClassStats**](EnrollmentsApi.md#enrollmentscontrollergetclassstats) | **GET** /api/v1/enrollments/class/{classSectionId}/stats | Get enrollment statistics for a class section
[**enrollmentsControllerGetStats**](EnrollmentsApi.md#enrollmentscontrollergetstats) | **GET** /api/v1/enrollments/stats | Get enrollment statistics
[**enrollmentsControllerPromote**](EnrollmentsApi.md#enrollmentscontrollerpromote) | **POST** /api/v1/enrollments/promote | Promote students from one class to another
[**enrollmentsControllerTransfer**](EnrollmentsApi.md#enrollmentscontrollertransfer) | **POST** /api/v1/enrollments/{id}/transfer | Transfer an enrollment to another class
[**enrollmentsControllerUpdate**](EnrollmentsApi.md#enrollmentscontrollerupdate) | **PATCH** /api/v1/enrollments/{id} | Update an enrollment
[**enrollmentsControllerWithdraw**](EnrollmentsApi.md#enrollmentscontrollerwithdraw) | **POST** /api/v1/enrollments/{id}/withdraw | Withdraw an enrollment


# **enrollmentsControllerBatchPromote**
> enrollmentsControllerBatchPromote()

Batch promote specific enrollments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();

try {
    api.enrollmentsControllerBatchPromote();
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerBatchPromote: $e\n');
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

# **enrollmentsControllerBatchWithdraw**
> enrollmentsControllerBatchWithdraw()

Batch withdraw enrollments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();

try {
    api.enrollmentsControllerBatchWithdraw();
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerBatchWithdraw: $e\n');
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

# **enrollmentsControllerBulkEnroll**
> enrollmentsControllerBulkEnroll()

Bulk enroll students

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();

try {
    api.enrollmentsControllerBulkEnroll();
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerBulkEnroll: $e\n');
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

# **enrollmentsControllerBulkEnrollStudents**
> enrollmentsControllerBulkEnrollStudents()

Bulk enroll multiple students into a class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();

try {
    api.enrollmentsControllerBulkEnrollStudents();
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerBulkEnrollStudents: $e\n');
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

# **enrollmentsControllerCheckExisting**
> enrollmentsControllerCheckExisting(studentId, classSectionId, academicYearId, status)

Check if an enrollment already exists

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String studentId = studentId_example; // String | 
final String classSectionId = classSectionId_example; // String | 
final String academicYearId = academicYearId_example; // String | 
final String status = status_example; // String | 

try {
    api.enrollmentsControllerCheckExisting(studentId, classSectionId, academicYearId, status);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerCheckExisting: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **classSectionId** | **String**|  | 
 **academicYearId** | **String**|  | 
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **enrollmentsControllerComplete**
> enrollmentsControllerComplete(id)

Mark an enrollment as complete

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String id = id_example; // String | 

try {
    api.enrollmentsControllerComplete(id);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerComplete: $e\n');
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

# **enrollmentsControllerCreate**
> enrollmentsControllerCreate(createEnrollmentDto)

Create a new enrollment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final CreateEnrollmentDto createEnrollmentDto = ; // CreateEnrollmentDto | 

try {
    api.enrollmentsControllerCreate(createEnrollmentDto);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createEnrollmentDto** | [**CreateEnrollmentDto**](CreateEnrollmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **enrollmentsControllerDelete**
> enrollmentsControllerDelete(id)

Delete an enrollment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String id = id_example; // String | 

try {
    api.enrollmentsControllerDelete(id);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerDelete: $e\n');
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

# **enrollmentsControllerFindAll**
> enrollmentsControllerFindAll(classSectionId, academicYearId, status)

List all enrollments with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String classSectionId = classSectionId_example; // String | 
final String academicYearId = academicYearId_example; // String | 
final String status = status_example; // String | 

try {
    api.enrollmentsControllerFindAll(classSectionId, academicYearId, status);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classSectionId** | **String**|  | 
 **academicYearId** | **String**|  | 
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **enrollmentsControllerFindByClass**
> enrollmentsControllerFindByClass(classSectionId, status)

Get enrollments for a class section

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String classSectionId = classSectionId_example; // String | 
final String status = status_example; // String | 

try {
    api.enrollmentsControllerFindByClass(classSectionId, status);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerFindByClass: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classSectionId** | **String**|  | 
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **enrollmentsControllerFindByClassDetailed**
> enrollmentsControllerFindByClassDetailed(classSectionId, status)

Get detailed enrollments for a class section

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String classSectionId = classSectionId_example; // String | 
final String status = status_example; // String | 

try {
    api.enrollmentsControllerFindByClassDetailed(classSectionId, status);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerFindByClassDetailed: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classSectionId** | **String**|  | 
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **enrollmentsControllerFindByStudent**
> enrollmentsControllerFindByStudent(studentId)

Get enrollments for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String studentId = studentId_example; // String | 

try {
    api.enrollmentsControllerFindByStudent(studentId);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerFindByStudent: $e\n');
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

# **enrollmentsControllerFindByStudentDetailed**
> enrollmentsControllerFindByStudentDetailed(studentId)

Get detailed enrollments for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String studentId = studentId_example; // String | 

try {
    api.enrollmentsControllerFindByStudentDetailed(studentId);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerFindByStudentDetailed: $e\n');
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

# **enrollmentsControllerFindOne**
> enrollmentsControllerFindOne(id)

Get a single enrollment by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String id = id_example; // String | 

try {
    api.enrollmentsControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerFindOne: $e\n');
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

# **enrollmentsControllerGetActiveCount**
> enrollmentsControllerGetActiveCount(classSectionId)

Get active enrollment count for a class section

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String classSectionId = classSectionId_example; // String | 

try {
    api.enrollmentsControllerGetActiveCount(classSectionId);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerGetActiveCount: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classSectionId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **enrollmentsControllerGetClassStats**
> enrollmentsControllerGetClassStats(classSectionId)

Get enrollment statistics for a class section

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String classSectionId = classSectionId_example; // String | 

try {
    api.enrollmentsControllerGetClassStats(classSectionId);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerGetClassStats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classSectionId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **enrollmentsControllerGetStats**
> enrollmentsControllerGetStats(academicYearId)

Get enrollment statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String academicYearId = academicYearId_example; // String | 

try {
    api.enrollmentsControllerGetStats(academicYearId);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerGetStats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **academicYearId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **enrollmentsControllerPromote**
> enrollmentsControllerPromote()

Promote students from one class to another

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();

try {
    api.enrollmentsControllerPromote();
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerPromote: $e\n');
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

# **enrollmentsControllerTransfer**
> enrollmentsControllerTransfer(id)

Transfer an enrollment to another class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String id = id_example; // String | 

try {
    api.enrollmentsControllerTransfer(id);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerTransfer: $e\n');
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

# **enrollmentsControllerUpdate**
> enrollmentsControllerUpdate(id)

Update an enrollment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String id = id_example; // String | 

try {
    api.enrollmentsControllerUpdate(id);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerUpdate: $e\n');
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

# **enrollmentsControllerWithdraw**
> enrollmentsControllerWithdraw(id)

Withdraw an enrollment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEnrollmentsApi();
final String id = id_example; // String | 

try {
    api.enrollmentsControllerWithdraw(id);
} on DioException catch (e) {
    print('Exception when calling EnrollmentsApi->enrollmentsControllerWithdraw: $e\n');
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

