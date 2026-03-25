# brightpath_api.api.SyncApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**syncControllerGetOfflinePack**](SyncApi.md#synccontrollergetofflinepack) | **POST** /api/v1/sync/offline-pack | Get offline data pack for PWA
[**syncControllerSyncTable**](SyncApi.md#synccontrollersynctable) | **POST** /api/v1/sync/{table} | Sync table data for offline PWA


# **syncControllerGetOfflinePack**
> syncControllerGetOfflinePack()

Get offline data pack for PWA

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSyncApi();

try {
    api.syncControllerGetOfflinePack();
} on DioException catch (e) {
    print('Exception when calling SyncApi->syncControllerGetOfflinePack: $e\n');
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

# **syncControllerSyncTable**
> syncControllerSyncTable(table)

Sync table data for offline PWA

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSyncApi();
final String table = table_example; // String | 

try {
    api.syncControllerSyncTable(table);
} on DioException catch (e) {
    print('Exception when calling SyncApi->syncControllerSyncTable: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **table** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

