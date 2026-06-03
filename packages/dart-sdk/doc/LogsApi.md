# brightpath_api.api.LogsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**logsControllerLogDebug**](LogsApi.md#logscontrollerlogdebug) | **POST** /api/v1/logs/debug | Log debug info from the frontend
[**logsControllerLogError**](LogsApi.md#logscontrollerlogerror) | **POST** /api/v1/logs/errors | Log an error from the frontend


# **logsControllerLogDebug**
> logsControllerLogDebug()

Log debug info from the frontend

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLogsApi();

try {
    api.logsControllerLogDebug();
} on DioException catch (e) {
    print('Exception when calling LogsApi->logsControllerLogDebug: $e\n');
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

# **logsControllerLogError**
> logsControllerLogError()

Log an error from the frontend

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLogsApi();

try {
    api.logsControllerLogError();
} on DioException catch (e) {
    print('Exception when calling LogsApi->logsControllerLogError: $e\n');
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

