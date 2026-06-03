# brightpath_api.api.LMSApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**lmsControllerGetMaterialsDetailed**](LMSApi.md#lmscontrollergetmaterialsdetailed) | **GET** /api/v1/lms/materials/detailed | Get course materials with details


# **lmsControllerGetMaterialsDetailed**
> lmsControllerGetMaterialsDetailed()

Get course materials with details

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLMSApi();

try {
    api.lmsControllerGetMaterialsDetailed();
} on DioException catch (e) {
    print('Exception when calling LMSApi->lmsControllerGetMaterialsDetailed: $e\n');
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

