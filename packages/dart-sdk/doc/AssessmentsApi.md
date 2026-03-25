# brightpath_api.api.AssessmentsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**assessmentsControllerCreate**](AssessmentsApi.md#assessmentscontrollercreate) | **POST** /api/v1/assessments | Create a new assessment
[**assessmentsControllerFindAll**](AssessmentsApi.md#assessmentscontrollerfindall) | **GET** /api/v1/assessments | List all assessments with optional filters
[**assessmentsControllerFindGrades**](AssessmentsApi.md#assessmentscontrollerfindgrades) | **GET** /api/v1/assessments/{id}/grades | Get grades for an assessment
[**assessmentsControllerFindOne**](AssessmentsApi.md#assessmentscontrollerfindone) | **GET** /api/v1/assessments/{id} | Get a single assessment by ID
[**assessmentsControllerGetStatistics**](AssessmentsApi.md#assessmentscontrollergetstatistics) | **GET** /api/v1/assessments/{id}/statistics | Get assessment statistics
[**assessmentsControllerRemove**](AssessmentsApi.md#assessmentscontrollerremove) | **DELETE** /api/v1/assessments/{id} | Delete an assessment
[**assessmentsControllerUpdate**](AssessmentsApi.md#assessmentscontrollerupdate) | **PATCH** /api/v1/assessments/{id} | Update an assessment
[**assessmentsControllerUpdateStatus**](AssessmentsApi.md#assessmentscontrollerupdatestatus) | **PATCH** /api/v1/assessments/{id}/status | Update assessment status


# **assessmentsControllerCreate**
> assessmentsControllerCreate(createAssessmentDto)

Create a new assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssessmentsApi();
final CreateAssessmentDto createAssessmentDto = ; // CreateAssessmentDto | 

try {
    api.assessmentsControllerCreate(createAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling AssessmentsApi->assessmentsControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAssessmentDto** | [**CreateAssessmentDto**](CreateAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assessmentsControllerFindAll**
> assessmentsControllerFindAll(tenantId, classId, termId, subjectId, status)

List all assessments with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssessmentsApi();
final String tenantId = tenantId_example; // String | 
final String classId = classId_example; // String | 
final String termId = termId_example; // String | 
final String subjectId = subjectId_example; // String | 
final String status = status_example; // String | 

try {
    api.assessmentsControllerFindAll(tenantId, classId, termId, subjectId, status);
} on DioException catch (e) {
    print('Exception when calling AssessmentsApi->assessmentsControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**|  | 
 **classId** | **String**|  | 
 **termId** | **String**|  | 
 **subjectId** | **String**|  | 
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assessmentsControllerFindGrades**
> assessmentsControllerFindGrades(id, tenantId)

Get grades for an assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssessmentsApi();
final String id = id_example; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.assessmentsControllerFindGrades(id, tenantId);
} on DioException catch (e) {
    print('Exception when calling AssessmentsApi->assessmentsControllerFindGrades: $e\n');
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

# **assessmentsControllerFindOne**
> assessmentsControllerFindOne(id, tenantId)

Get a single assessment by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssessmentsApi();
final String id = id_example; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.assessmentsControllerFindOne(id, tenantId);
} on DioException catch (e) {
    print('Exception when calling AssessmentsApi->assessmentsControllerFindOne: $e\n');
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

# **assessmentsControllerGetStatistics**
> assessmentsControllerGetStatistics(id, tenantId)

Get assessment statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssessmentsApi();
final String id = id_example; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.assessmentsControllerGetStatistics(id, tenantId);
} on DioException catch (e) {
    print('Exception when calling AssessmentsApi->assessmentsControllerGetStatistics: $e\n');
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

# **assessmentsControllerRemove**
> assessmentsControllerRemove(id, tenantId)

Delete an assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssessmentsApi();
final String id = id_example; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.assessmentsControllerRemove(id, tenantId);
} on DioException catch (e) {
    print('Exception when calling AssessmentsApi->assessmentsControllerRemove: $e\n');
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

# **assessmentsControllerUpdate**
> assessmentsControllerUpdate(id, tenantId, updateAssessmentDto)

Update an assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssessmentsApi();
final String id = id_example; // String | 
final String tenantId = tenantId_example; // String | 
final UpdateAssessmentDto updateAssessmentDto = ; // UpdateAssessmentDto | 

try {
    api.assessmentsControllerUpdate(id, tenantId, updateAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling AssessmentsApi->assessmentsControllerUpdate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **tenantId** | **String**|  | 
 **updateAssessmentDto** | [**UpdateAssessmentDto**](UpdateAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assessmentsControllerUpdateStatus**
> assessmentsControllerUpdateStatus(id, tenantId)

Update assessment status

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssessmentsApi();
final String id = id_example; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.assessmentsControllerUpdateStatus(id, tenantId);
} on DioException catch (e) {
    print('Exception when calling AssessmentsApi->assessmentsControllerUpdateStatus: $e\n');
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

