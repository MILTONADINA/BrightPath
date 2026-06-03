# brightpath_api.api.IntegrationsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**integrationsControllerSaveCredentials**](IntegrationsApi.md#integrationscontrollersavecredentials) | **POST** /api/v1/integrations/credentials | Save integration credentials
[**integrationsControllerTestConnection**](IntegrationsApi.md#integrationscontrollertestconnection) | **POST** /api/v1/integrations/test/{type} | Test an integration connection


# **integrationsControllerSaveCredentials**
> integrationsControllerSaveCredentials()

Save integration credentials

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getIntegrationsApi();

try {
    api.integrationsControllerSaveCredentials();
} on DioException catch (e) {
    print('Exception when calling IntegrationsApi->integrationsControllerSaveCredentials: $e\n');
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

# **integrationsControllerTestConnection**
> integrationsControllerTestConnection(type)

Test an integration connection

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getIntegrationsApi();
final String type = type_example; // String | 

try {
    api.integrationsControllerTestConnection(type);
} on DioException catch (e) {
    print('Exception when calling IntegrationsApi->integrationsControllerTestConnection: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **type** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

