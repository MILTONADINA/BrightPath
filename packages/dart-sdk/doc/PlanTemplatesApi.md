# brightpath_api.api.PlanTemplatesApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**planTemplatesControllerCreate**](PlanTemplatesApi.md#plantemplatescontrollercreate) | **POST** /api/v1/plan-templates | Create a new plan template
[**planTemplatesControllerFindAll**](PlanTemplatesApi.md#plantemplatescontrollerfindall) | **GET** /api/v1/plan-templates | Get active plan templates


# **planTemplatesControllerCreate**
> planTemplatesControllerCreate()

Create a new plan template

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlanTemplatesApi();

try {
    api.planTemplatesControllerCreate();
} on DioException catch (e) {
    print('Exception when calling PlanTemplatesApi->planTemplatesControllerCreate: $e\n');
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

# **planTemplatesControllerFindAll**
> planTemplatesControllerFindAll(status)

Get active plan templates

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlanTemplatesApi();
final String status = status_example; // String | 

try {
    api.planTemplatesControllerFindAll(status);
} on DioException catch (e) {
    print('Exception when calling PlanTemplatesApi->planTemplatesControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

