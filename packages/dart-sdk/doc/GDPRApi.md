# brightpath_api.api.GDPRApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**gdprControllerCreateConsent**](GDPRApi.md#gdprcontrollercreateconsent) | **POST** /api/v1/gdpr/consents | Create or update a consent record
[**gdprControllerFindConsentsByUser**](GDPRApi.md#gdprcontrollerfindconsentsbyuser) | **GET** /api/v1/gdpr/consents/{userId} | Get consents for a user
[**gdprControllerRequestDataErasure**](GDPRApi.md#gdprcontrollerrequestdataerasure) | **POST** /api/v1/gdpr/data-erasure | Request data erasure for a user
[**gdprControllerRequestDataExport**](GDPRApi.md#gdprcontrollerrequestdataexport) | **POST** /api/v1/gdpr/data-export | Request a data export for a user
[**gdprControllerUpdateConsent**](GDPRApi.md#gdprcontrollerupdateconsent) | **PATCH** /api/v1/gdpr/consents/{consentId} | Update a consent record


# **gdprControllerCreateConsent**
> gdprControllerCreateConsent()

Create or update a consent record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGDPRApi();

try {
    api.gdprControllerCreateConsent();
} on DioException catch (e) {
    print('Exception when calling GDPRApi->gdprControllerCreateConsent: $e\n');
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

# **gdprControllerFindConsentsByUser**
> gdprControllerFindConsentsByUser(userId)

Get consents for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGDPRApi();
final String userId = userId_example; // String | 

try {
    api.gdprControllerFindConsentsByUser(userId);
} on DioException catch (e) {
    print('Exception when calling GDPRApi->gdprControllerFindConsentsByUser: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **userId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **gdprControllerRequestDataErasure**
> gdprControllerRequestDataErasure()

Request data erasure for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGDPRApi();

try {
    api.gdprControllerRequestDataErasure();
} on DioException catch (e) {
    print('Exception when calling GDPRApi->gdprControllerRequestDataErasure: $e\n');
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

# **gdprControllerRequestDataExport**
> gdprControllerRequestDataExport()

Request a data export for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGDPRApi();

try {
    api.gdprControllerRequestDataExport();
} on DioException catch (e) {
    print('Exception when calling GDPRApi->gdprControllerRequestDataExport: $e\n');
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

# **gdprControllerUpdateConsent**
> gdprControllerUpdateConsent(consentId)

Update a consent record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGDPRApi();
final String consentId = consentId_example; // String | 

try {
    api.gdprControllerUpdateConsent(consentId);
} on DioException catch (e) {
    print('Exception when calling GDPRApi->gdprControllerUpdateConsent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **consentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

