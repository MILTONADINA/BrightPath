# brightpath_api.api.DepartmentsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**departmentsControllerFindAll**](DepartmentsApi.md#departmentscontrollerfindall) | **GET** /api/v1/departments | List all departments
[**departmentsControllerGetStats**](DepartmentsApi.md#departmentscontrollergetstats) | **GET** /api/v1/departments/{id}/stats | Get department statistics


# **departmentsControllerFindAll**
> departmentsControllerFindAll(schoolId)

List all departments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDepartmentsApi();
final String schoolId = schoolId_example; // String | 

try {
    api.departmentsControllerFindAll(schoolId);
} on DioException catch (e) {
    print('Exception when calling DepartmentsApi->departmentsControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **schoolId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **departmentsControllerGetStats**
> departmentsControllerGetStats(id)

Get department statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDepartmentsApi();
final String id = id_example; // String | 

try {
    api.departmentsControllerGetStats(id);
} on DioException catch (e) {
    print('Exception when calling DepartmentsApi->departmentsControllerGetStats: $e\n');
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

