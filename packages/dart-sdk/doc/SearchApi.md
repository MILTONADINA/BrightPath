# brightpath_api.api.SearchApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**searchControllerGetStats**](SearchApi.md#searchcontrollergetstats) | **GET** /api/v1/search/stats | Get search statistics
[**searchControllerGlobalSearch**](SearchApi.md#searchcontrollerglobalsearch) | **GET** /api/v1/search | Global search across all entities
[**searchControllerHealth**](SearchApi.md#searchcontrollerhealth) | **GET** /api/v1/search/health | Search service health check
[**searchControllerSearchStudents**](SearchApi.md#searchcontrollersearchstudents) | **GET** /api/v1/search/students | Search students


# **searchControllerGetStats**
> searchControllerGetStats()

Get search statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSearchApi();

try {
    api.searchControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling SearchApi->searchControllerGetStats: $e\n');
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

# **searchControllerGlobalSearch**
> searchControllerGlobalSearch(q, tenantId, limit)

Global search across all entities

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSearchApi();
final String q = q_example; // String | 
final String tenantId = tenantId_example; // String | 
final num limit = 8.14; // num | 

try {
    api.searchControllerGlobalSearch(q, tenantId, limit);
} on DioException catch (e) {
    print('Exception when calling SearchApi->searchControllerGlobalSearch: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **q** | **String**|  | 
 **tenantId** | **String**|  | 
 **limit** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **searchControllerHealth**
> searchControllerHealth()

Search service health check

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSearchApi();

try {
    api.searchControllerHealth();
} on DioException catch (e) {
    print('Exception when calling SearchApi->searchControllerHealth: $e\n');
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

# **searchControllerSearchStudents**
> searchControllerSearchStudents(q, tenantId, status, limit, offset)

Search students

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSearchApi();
final String q = q_example; // String | 
final String tenantId = tenantId_example; // String | 
final String status = status_example; // String | 
final num limit = 8.14; // num | 
final num offset = 8.14; // num | 

try {
    api.searchControllerSearchStudents(q, tenantId, status, limit, offset);
} on DioException catch (e) {
    print('Exception when calling SearchApi->searchControllerSearchStudents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **q** | **String**|  | 
 **tenantId** | **String**|  | 
 **status** | **String**|  | 
 **limit** | **num**|  | 
 **offset** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

