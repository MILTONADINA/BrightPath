# brightpath_api.api.AdminApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**adminControllerCleanupTestData**](AdminApi.md#admincontrollercleanuptestdata) | **DELETE** /api/v1/admin/test-data/cleanup | Clean up test data (non-production only)
[**adminControllerGetImportHistory**](AdminApi.md#admincontrollergetimporthistory) | **GET** /api/v1/admin/import-history | Get import history for the current tenant


# **adminControllerCleanupTestData**
> adminControllerCleanupTestData()

Clean up test data (non-production only)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAdminApi();

try {
    api.adminControllerCleanupTestData();
} on DioException catch (e) {
    print('Exception when calling AdminApi->adminControllerCleanupTestData: $e\n');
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

# **adminControllerGetImportHistory**
> adminControllerGetImportHistory(limit)

Get import history for the current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAdminApi();
final String limit = limit_example; // String | 

try {
    api.adminControllerGetImportHistory(limit);
} on DioException catch (e) {
    print('Exception when calling AdminApi->adminControllerGetImportHistory: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

