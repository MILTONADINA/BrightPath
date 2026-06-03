# brightpath_api.api.ExportApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**exportControllerExportGrades**](ExportApi.md#exportcontrollerexportgrades) | **GET** /api/v1/export/grades/{format} | Export grades in CSV, Excel, or PDF format
[**exportControllerExportStudents**](ExportApi.md#exportcontrollerexportstudents) | **GET** /api/v1/export/students/{format} | Export students in CSV, Excel, or PDF format
[**exportControllerGetStaffJson**](ExportApi.md#exportcontrollergetstaffjson) | **GET** /api/v1/export/staff/json | Get staff data as JSON
[**exportControllerGetStudentsJson**](ExportApi.md#exportcontrollergetstudentsjson) | **GET** /api/v1/export/students/json | Get students data as JSON


# **exportControllerExportGrades**
> exportControllerExportGrades(format, studentId, termId)

Export grades in CSV, Excel, or PDF format

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExportApi();
final String format = format_example; // String | 
final String studentId = studentId_example; // String | 
final String termId = termId_example; // String | 

try {
    api.exportControllerExportGrades(format, studentId, termId);
} on DioException catch (e) {
    print('Exception when calling ExportApi->exportControllerExportGrades: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **format** | **String**|  | 
 **studentId** | **String**|  | 
 **termId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **exportControllerExportStudents**
> exportControllerExportStudents(format, tenantId)

Export students in CSV, Excel, or PDF format

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExportApi();
final String format = format_example; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.exportControllerExportStudents(format, tenantId);
} on DioException catch (e) {
    print('Exception when calling ExportApi->exportControllerExportStudents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **format** | **String**|  | 
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **exportControllerGetStaffJson**
> exportControllerGetStaffJson(tenantId)

Get staff data as JSON

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExportApi();
final String tenantId = tenantId_example; // String | 

try {
    api.exportControllerGetStaffJson(tenantId);
} on DioException catch (e) {
    print('Exception when calling ExportApi->exportControllerGetStaffJson: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **exportControllerGetStudentsJson**
> exportControllerGetStudentsJson(tenantId)

Get students data as JSON

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExportApi();
final String tenantId = tenantId_example; // String | 

try {
    api.exportControllerGetStudentsJson(tenantId);
} on DioException catch (e) {
    print('Exception when calling ExportApi->exportControllerGetStudentsJson: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

