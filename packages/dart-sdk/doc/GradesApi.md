# brightpath_api.api.GradesApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**gradesControllerBulkUpsert**](GradesApi.md#gradescontrollerbulkupsert) | **POST** /api/v1/grades/bulk-upsert | Bulk create or update grade entries
[**gradesControllerCalculateAverage**](GradesApi.md#gradescontrollercalculateaverage) | **GET** /api/v1/grades/average/{studentId}/{subjectId}/{termId} | Calculate weighted average for a student in a subject for a term
[**gradesControllerCreate**](GradesApi.md#gradescontrollercreate) | **POST** /api/v1/grades | Create a single grade entry
[**gradesControllerCreateBulk**](GradesApi.md#gradescontrollercreatebulk) | **POST** /api/v1/grades/bulk | Create multiple grade entries at once
[**gradesControllerFindAll**](GradesApi.md#gradescontrollerfindall) | **GET** /api/v1/grades | List grades with optional filters
[**gradesControllerFindByStudent**](GradesApi.md#gradescontrollerfindbystudent) | **GET** /api/v1/grades/student/{studentId} | Get all grades for a specific student
[**gradesControllerGetAssessmentDetail**](GradesApi.md#gradescontrollergetassessmentdetail) | **GET** /api/v1/grades/assessments/{id}/detail | Get detailed assessment info with grade statistics
[**gradesControllerGetGradeStatistics**](GradesApi.md#gradescontrollergetgradestatistics) | **GET** /api/v1/grades/statistics | Get grade statistics (distribution, averages) for a class/subject/assessment
[**gradesControllerGetReportCard**](GradesApi.md#gradescontrollergetreportcard) | **GET** /api/v1/grades/report-card/{studentId} | Generate a report card for a student
[**gradesControllerGetTranscript**](GradesApi.md#gradescontrollergettranscript) | **GET** /api/v1/grades/transcript/{studentId} | Generate a full academic transcript for a student
[**gradesControllerImportGrades**](GradesApi.md#gradescontrollerimportgrades) | **POST** /api/v1/grades/assessments/{id}/import | Import grades for an assessment from bulk data
[**gradesControllerPublish**](GradesApi.md#gradescontrollerpublish) | **POST** /api/v1/grades/{id}/publish | Publish a grade (make visible to students/parents)
[**gradesControllerPublishBulk**](GradesApi.md#gradescontrollerpublishbulk) | **POST** /api/v1/grades/publish-bulk | Bulk publish multiple grades
[**gradesControllerRejectAssessment**](GradesApi.md#gradescontrollerrejectassessment) | **POST** /api/v1/grades/assessments/{id}/reject | Reject an assessment — returns to teacher for corrections
[**gradesControllerReleaseGrades**](GradesApi.md#gradescontrollerreleasegrades) | **POST** /api/v1/grades/assessments/{id}/release | Release grades to students and parents
[**gradesControllerRemove**](GradesApi.md#gradescontrollerremove) | **DELETE** /api/v1/grades/{id} | Delete a grade entry
[**gradesControllerSetupGradingSystems**](GradesApi.md#gradescontrollersetupgradingsystems) | **POST** /api/v1/grades/grading-systems | Set up grading systems for a tenant (percentage, letter, points)
[**gradesControllerUpdate**](GradesApi.md#gradescontrollerupdate) | **PATCH** /api/v1/grades/{id} | Update a grade entry
[**gradesControllerUpsert**](GradesApi.md#gradescontrollerupsert) | **POST** /api/v1/grades/upsert | Create or update a grade entry (upsert)
[**gradesControllerVerifyAsExamOfficer**](GradesApi.md#gradescontrollerverifyasexamofficer) | **POST** /api/v1/grades/assessments/{id}/verify-exam-officer | Exam officer verifies an assessment&#39;s grades
[**gradesControllerVerifyAsHOD**](GradesApi.md#gradescontrollerverifyashod) | **POST** /api/v1/grades/assessments/{id}/verify-hod | HOD verifies/approves an assessment&#39;s grades


# **gradesControllerBulkUpsert**
> gradesControllerBulkUpsert(requestBody)

Bulk create or update grade entries

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final BuiltList<String> requestBody = ; // BuiltList<String> | 

try {
    api.gradesControllerBulkUpsert(requestBody);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerBulkUpsert: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **requestBody** | [**BuiltList&lt;String&gt;**](String.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerCalculateAverage**
> gradesControllerCalculateAverage(studentId, subjectId, termId, tenantId)

Calculate weighted average for a student in a subject for a term

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String subjectId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String termId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.gradesControllerCalculateAverage(studentId, subjectId, termId, tenantId);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerCalculateAverage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **subjectId** | **String**|  | 
 **termId** | **String**|  | 
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerCreate**
> gradesControllerCreate(createGradeDto)

Create a single grade entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final CreateGradeDto createGradeDto = ; // CreateGradeDto | 

try {
    api.gradesControllerCreate(createGradeDto);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createGradeDto** | [**CreateGradeDto**](CreateGradeDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerCreateBulk**
> gradesControllerCreateBulk(requestBody)

Create multiple grade entries at once

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final BuiltList<String> requestBody = ; // BuiltList<String> | 

try {
    api.gradesControllerCreateBulk(requestBody);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerCreateBulk: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **requestBody** | [**BuiltList&lt;String&gt;**](String.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerFindAll**
> gradesControllerFindAll(tenantId, studentId, subjectId, classId, termId, assessmentId)

List grades with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String tenantId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Tenant ID
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by student
final String subjectId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by subject
final String classId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by class
final String termId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by term
final String assessmentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by assessment

try {
    api.gradesControllerFindAll(tenantId, studentId, subjectId, classId, termId, assessmentId);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**| Tenant ID | [optional] 
 **studentId** | **String**| Filter by student | [optional] 
 **subjectId** | **String**| Filter by subject | [optional] 
 **classId** | **String**| Filter by class | [optional] 
 **termId** | **String**| Filter by term | [optional] 
 **assessmentId** | **String**| Filter by assessment | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerFindByStudent**
> gradesControllerFindByStudent(studentId, tenantId, termId)

Get all grades for a specific student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String tenantId = tenantId_example; // String | 
final String termId = termId_example; // String | 

try {
    api.gradesControllerFindByStudent(studentId, tenantId, termId);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerFindByStudent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **tenantId** | **String**|  | 
 **termId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerGetAssessmentDetail**
> gradesControllerGetAssessmentDetail(id)

Get detailed assessment info with grade statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.gradesControllerGetAssessmentDetail(id);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerGetAssessmentDetail: $e\n');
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

# **gradesControllerGetGradeStatistics**
> gradesControllerGetGradeStatistics(tenantId, classId, subjectId, assessmentId)

Get grade statistics (distribution, averages) for a class/subject/assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String tenantId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Tenant ID
final String classId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Class ID
final String subjectId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Subject ID
final String assessmentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Assessment ID

try {
    api.gradesControllerGetGradeStatistics(tenantId, classId, subjectId, assessmentId);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerGetGradeStatistics: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**| Tenant ID | [optional] 
 **classId** | **String**| Class ID | [optional] 
 **subjectId** | **String**| Subject ID | [optional] 
 **assessmentId** | **String**| Assessment ID | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerGetReportCard**
> gradesControllerGetReportCard(studentId, termId, tenantId)

Generate a report card for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String termId = termId_example; // String | Term ID for report card
final String tenantId = tenantId_example; // String | 

try {
    api.gradesControllerGetReportCard(studentId, termId, tenantId);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerGetReportCard: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **termId** | **String**| Term ID for report card | 
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerGetTranscript**
> gradesControllerGetTranscript(studentId, tenantId)

Generate a full academic transcript for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.gradesControllerGetTranscript(studentId, tenantId);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerGetTranscript: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerImportGrades**
> gradesControllerImportGrades(id, bulkGradeEntryDto)

Import grades for an assessment from bulk data

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Assessment ID
final BulkGradeEntryDto bulkGradeEntryDto = ; // BulkGradeEntryDto | 

try {
    api.gradesControllerImportGrades(id, bulkGradeEntryDto);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerImportGrades: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**| Assessment ID | 
 **bulkGradeEntryDto** | [**BulkGradeEntryDto**](BulkGradeEntryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerPublish**
> gradesControllerPublish(id, tenantId)

Publish a grade (make visible to students/parents)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.gradesControllerPublish(id, tenantId);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerPublish: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerPublishBulk**
> gradesControllerPublishBulk(tenantId, requestBody)

Bulk publish multiple grades

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String tenantId = tenantId_example; // String | 
final BuiltList<String> requestBody = ; // BuiltList<String> | 

try {
    api.gradesControllerPublishBulk(tenantId, requestBody);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerPublishBulk: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**|  | 
 **requestBody** | [**BuiltList&lt;String&gt;**](String.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerRejectAssessment**
> gradesControllerRejectAssessment(id, voidAssessmentDto)

Reject an assessment — returns to teacher for corrections

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final VoidAssessmentDto voidAssessmentDto = ; // VoidAssessmentDto | 

try {
    api.gradesControllerRejectAssessment(id, voidAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerRejectAssessment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **voidAssessmentDto** | [**VoidAssessmentDto**](VoidAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerReleaseGrades**
> gradesControllerReleaseGrades(id)

Release grades to students and parents

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.gradesControllerReleaseGrades(id);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerReleaseGrades: $e\n');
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

# **gradesControllerRemove**
> gradesControllerRemove(id, tenantId)

Delete a grade entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.gradesControllerRemove(id, tenantId);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerRemove: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerSetupGradingSystems**
> gradesControllerSetupGradingSystems(tenantId, setupGradingSystemsDto)

Set up grading systems for a tenant (percentage, letter, points)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String tenantId = tenantId_example; // String | 
final SetupGradingSystemsDto setupGradingSystemsDto = ; // SetupGradingSystemsDto | 

try {
    api.gradesControllerSetupGradingSystems(tenantId, setupGradingSystemsDto);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerSetupGradingSystems: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**|  | 
 **setupGradingSystemsDto** | [**SetupGradingSystemsDto**](SetupGradingSystemsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerUpdate**
> gradesControllerUpdate(id, tenantId, updateGradeDto)

Update a grade entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String tenantId = tenantId_example; // String | 
final UpdateGradeDto updateGradeDto = ; // UpdateGradeDto | 

try {
    api.gradesControllerUpdate(id, tenantId, updateGradeDto);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerUpdate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **tenantId** | **String**|  | 
 **updateGradeDto** | [**UpdateGradeDto**](UpdateGradeDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerUpsert**
> gradesControllerUpsert(createGradeDto)

Create or update a grade entry (upsert)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final CreateGradeDto createGradeDto = ; // CreateGradeDto | 

try {
    api.gradesControllerUpsert(createGradeDto);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerUpsert: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createGradeDto** | [**CreateGradeDto**](CreateGradeDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerVerifyAsExamOfficer**
> gradesControllerVerifyAsExamOfficer(id, approveGradeDto)

Exam officer verifies an assessment's grades

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final ApproveGradeDto approveGradeDto = ; // ApproveGradeDto | 

try {
    api.gradesControllerVerifyAsExamOfficer(id, approveGradeDto);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerVerifyAsExamOfficer: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **approveGradeDto** | [**ApproveGradeDto**](ApproveGradeDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gradesControllerVerifyAsHOD**
> gradesControllerVerifyAsHOD(id, approveGradeDto)

HOD verifies/approves an assessment's grades

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGradesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Assessment ID
final ApproveGradeDto approveGradeDto = ; // ApproveGradeDto | 

try {
    api.gradesControllerVerifyAsHOD(id, approveGradeDto);
} on DioException catch (e) {
    print('Exception when calling GradesApi->gradesControllerVerifyAsHOD: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**| Assessment ID | 
 **approveGradeDto** | [**ApproveGradeDto**](ApproveGradeDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

