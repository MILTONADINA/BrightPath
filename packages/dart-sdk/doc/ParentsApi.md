# brightpath_api.api.ParentsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**parentsControllerGetActiveChildren**](ParentsApi.md#parentscontrollergetactivechildren) | **GET** /api/v1/parents/{parentId}/children/active | Get active children for a parent
[**parentsControllerGetChildren**](ParentsApi.md#parentscontrollergetchildren) | **GET** /api/v1/parents/{parentId}/children | Get children for a parent
[**parentsControllerGetConsentRecords**](ParentsApi.md#parentscontrollergetconsentrecords) | **GET** /api/v1/parents/{parentId}/consent-records | Get consent records for a parent
[**parentsControllerGetConsents**](ParentsApi.md#parentscontrollergetconsents) | **GET** /api/v1/parents/{parentId}/consents | Get parental consents
[**parentsControllerGetLinkedStudents**](ParentsApi.md#parentscontrollergetlinkedstudents) | **GET** /api/v1/parents/{parentId}/linked-students | Get linked students for a parent
[**parentsControllerGrantConsent**](ParentsApi.md#parentscontrollergrantconsent) | **POST** /api/v1/parents/{parentId}/consents/grant | Grant consent for a child
[**parentsControllerRespondToConsent**](ParentsApi.md#parentscontrollerrespondtoconsent) | **POST** /api/v1/parents/consents/{consentId}/respond | Respond to a consent request


# **parentsControllerGetActiveChildren**
> parentsControllerGetActiveChildren(parentId)

Get active children for a parent

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getParentsApi();
final String parentId = parentId_example; // String | 

try {
    api.parentsControllerGetActiveChildren(parentId);
} on DioException catch (e) {
    print('Exception when calling ParentsApi->parentsControllerGetActiveChildren: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **parentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **parentsControllerGetChildren**
> parentsControllerGetChildren(parentId)

Get children for a parent

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getParentsApi();
final String parentId = parentId_example; // String | 

try {
    api.parentsControllerGetChildren(parentId);
} on DioException catch (e) {
    print('Exception when calling ParentsApi->parentsControllerGetChildren: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **parentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **parentsControllerGetConsentRecords**
> parentsControllerGetConsentRecords(parentId)

Get consent records for a parent

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getParentsApi();
final String parentId = parentId_example; // String | 

try {
    api.parentsControllerGetConsentRecords(parentId);
} on DioException catch (e) {
    print('Exception when calling ParentsApi->parentsControllerGetConsentRecords: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **parentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **parentsControllerGetConsents**
> parentsControllerGetConsents(parentId)

Get parental consents

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getParentsApi();
final String parentId = parentId_example; // String | 

try {
    api.parentsControllerGetConsents(parentId);
} on DioException catch (e) {
    print('Exception when calling ParentsApi->parentsControllerGetConsents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **parentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **parentsControllerGetLinkedStudents**
> parentsControllerGetLinkedStudents(parentId)

Get linked students for a parent

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getParentsApi();
final String parentId = parentId_example; // String | 

try {
    api.parentsControllerGetLinkedStudents(parentId);
} on DioException catch (e) {
    print('Exception when calling ParentsApi->parentsControllerGetLinkedStudents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **parentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **parentsControllerGrantConsent**
> parentsControllerGrantConsent(parentId)

Grant consent for a child

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getParentsApi();
final String parentId = parentId_example; // String | 

try {
    api.parentsControllerGrantConsent(parentId);
} on DioException catch (e) {
    print('Exception when calling ParentsApi->parentsControllerGrantConsent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **parentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **parentsControllerRespondToConsent**
> parentsControllerRespondToConsent(consentId)

Respond to a consent request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getParentsApi();
final String consentId = consentId_example; // String | 

try {
    api.parentsControllerRespondToConsent(consentId);
} on DioException catch (e) {
    print('Exception when calling ParentsApi->parentsControllerRespondToConsent: $e\n');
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

