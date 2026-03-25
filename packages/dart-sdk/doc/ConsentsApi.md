# brightpath_api.api.ConsentsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**consentsControllerBatchCheckConsents**](ConsentsApi.md#consentscontrollerbatchcheckconsents) | **POST** /api/v1/consents/batch-check | Batch check consents for multiple users
[**consentsControllerCheckConsent**](ConsentsApi.md#consentscontrollercheckconsent) | **GET** /api/v1/consents/check | Check if user has opted in to a consent type
[**consentsControllerGrantConsent**](ConsentsApi.md#consentscontrollergrantconsent) | **POST** /api/v1/consents | Grant consent
[**consentsControllerRevokeConsent**](ConsentsApi.md#consentscontrollerrevokeconsent) | **POST** /api/v1/consents/revoke | Revoke consent


# **consentsControllerBatchCheckConsents**
> consentsControllerBatchCheckConsents()

Batch check consents for multiple users

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getConsentsApi();

try {
    api.consentsControllerBatchCheckConsents();
} on DioException catch (e) {
    print('Exception when calling ConsentsApi->consentsControllerBatchCheckConsents: $e\n');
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

# **consentsControllerCheckConsent**
> consentsControllerCheckConsent(type)

Check if user has opted in to a consent type

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getConsentsApi();
final String type = type_example; // String | 

try {
    api.consentsControllerCheckConsent(type);
} on DioException catch (e) {
    print('Exception when calling ConsentsApi->consentsControllerCheckConsent: $e\n');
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

# **consentsControllerGrantConsent**
> consentsControllerGrantConsent()

Grant consent

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getConsentsApi();

try {
    api.consentsControllerGrantConsent();
} on DioException catch (e) {
    print('Exception when calling ConsentsApi->consentsControllerGrantConsent: $e\n');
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

# **consentsControllerRevokeConsent**
> consentsControllerRevokeConsent()

Revoke consent

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getConsentsApi();

try {
    api.consentsControllerRevokeConsent();
} on DioException catch (e) {
    print('Exception when calling ConsentsApi->consentsControllerRevokeConsent: $e\n');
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

