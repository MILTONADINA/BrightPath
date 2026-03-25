# brightpath_api.api.MedicalRecordsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**medicalRecordsControllerCreate**](MedicalRecordsApi.md#medicalrecordscontrollercreate) | **POST** /api/v1/medical-records | Create a medical record for a student
[**medicalRecordsControllerFindAll**](MedicalRecordsApi.md#medicalrecordscontrollerfindall) | **GET** /api/v1/medical-records | List all medical records for the tenant
[**medicalRecordsControllerFindByStudent**](MedicalRecordsApi.md#medicalrecordscontrollerfindbystudent) | **GET** /api/v1/medical-records/student/{studentId} | Get medical records for a specific student
[**medicalRecordsControllerGetEmergencyInfo**](MedicalRecordsApi.md#medicalrecordscontrollergetemergencyinfo) | **GET** /api/v1/medical-records/emergency/{studentId} | Get emergency medical info for a student
[**medicalRecordsControllerRemove**](MedicalRecordsApi.md#medicalrecordscontrollerremove) | **DELETE** /api/v1/medical-records/student/{studentId} | Delete medical record for a student
[**medicalRecordsControllerUpdate**](MedicalRecordsApi.md#medicalrecordscontrollerupdate) | **PATCH** /api/v1/medical-records/student/{studentId} | Update medical record for a student


# **medicalRecordsControllerCreate**
> medicalRecordsControllerCreate(createMedicalRecordDto)

Create a medical record for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getMedicalRecordsApi();
final CreateMedicalRecordDto createMedicalRecordDto = ; // CreateMedicalRecordDto | 

try {
    api.medicalRecordsControllerCreate(createMedicalRecordDto);
} on DioException catch (e) {
    print('Exception when calling MedicalRecordsApi->medicalRecordsControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createMedicalRecordDto** | [**CreateMedicalRecordDto**](CreateMedicalRecordDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **medicalRecordsControllerFindAll**
> medicalRecordsControllerFindAll()

List all medical records for the tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getMedicalRecordsApi();

try {
    api.medicalRecordsControllerFindAll();
} on DioException catch (e) {
    print('Exception when calling MedicalRecordsApi->medicalRecordsControllerFindAll: $e\n');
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

# **medicalRecordsControllerFindByStudent**
> medicalRecordsControllerFindByStudent(studentId)

Get medical records for a specific student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getMedicalRecordsApi();
final String studentId = studentId_example; // String | Student UUID

try {
    api.medicalRecordsControllerFindByStudent(studentId);
} on DioException catch (e) {
    print('Exception when calling MedicalRecordsApi->medicalRecordsControllerFindByStudent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**| Student UUID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **medicalRecordsControllerGetEmergencyInfo**
> medicalRecordsControllerGetEmergencyInfo(studentId)

Get emergency medical info for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getMedicalRecordsApi();
final String studentId = studentId_example; // String | Student UUID

try {
    api.medicalRecordsControllerGetEmergencyInfo(studentId);
} on DioException catch (e) {
    print('Exception when calling MedicalRecordsApi->medicalRecordsControllerGetEmergencyInfo: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**| Student UUID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **medicalRecordsControllerRemove**
> medicalRecordsControllerRemove(studentId)

Delete medical record for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getMedicalRecordsApi();
final String studentId = studentId_example; // String | Student UUID

try {
    api.medicalRecordsControllerRemove(studentId);
} on DioException catch (e) {
    print('Exception when calling MedicalRecordsApi->medicalRecordsControllerRemove: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**| Student UUID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **medicalRecordsControllerUpdate**
> medicalRecordsControllerUpdate(studentId, updateMedicalRecordDto)

Update medical record for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getMedicalRecordsApi();
final String studentId = studentId_example; // String | Student UUID
final UpdateMedicalRecordDto updateMedicalRecordDto = ; // UpdateMedicalRecordDto | 

try {
    api.medicalRecordsControllerUpdate(studentId, updateMedicalRecordDto);
} on DioException catch (e) {
    print('Exception when calling MedicalRecordsApi->medicalRecordsControllerUpdate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**| Student UUID | 
 **updateMedicalRecordDto** | [**UpdateMedicalRecordDto**](UpdateMedicalRecordDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

