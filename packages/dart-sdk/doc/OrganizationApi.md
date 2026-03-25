# brightpath_api.api.OrganizationApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**organizationControllerCompleteOnboarding**](OrganizationApi.md#organizationcontrollercompleteonboarding) | **POST** /api/v1/organization/onboarding-complete | Mark onboarding as complete
[**organizationControllerGetCountryPresets**](OrganizationApi.md#organizationcontrollergetcountrypresets) | **GET** /api/v1/organization/country-presets | Get country presets for organization configuration
[**organizationControllerGetCurrentOrganization**](OrganizationApi.md#organizationcontrollergetcurrentorganization) | **GET** /api/v1/organization/current | Get current organization details
[**organizationControllerGetLocales**](OrganizationApi.md#organizationcontrollergetlocales) | **GET** /api/v1/organization/locales | Get supported locales
[**organizationControllerGetOrgMetrics**](OrganizationApi.md#organizationcontrollergetorgmetrics) | **GET** /api/v1/organization/metrics | Get organization metrics
[**organizationControllerGetTenantOnboardingStatus**](OrganizationApi.md#organizationcontrollergettenantonboardingstatus) | **GET** /api/v1/organization/onboarding-status | Get tenant onboarding status (platform admin)
[**organizationControllerGetUserOnboardingState**](OrganizationApi.md#organizationcontrollergetuseronboardingstate) | **GET** /api/v1/organization/onboarding-state | Get current user onboarding state
[**organizationControllerInitializeOrganization**](OrganizationApi.md#organizationcontrollerinitializeorganization) | **POST** /api/v1/organization/initialize | Initialize a new organization
[**organizationControllerTrackOnboardingEvent**](OrganizationApi.md#organizationcontrollertrackonboardingevent) | **POST** /api/v1/organization/onboarding-event | Track an onboarding analytics event
[**organizationControllerUpdateOnboardingState**](OrganizationApi.md#organizationcontrollerupdateonboardingstate) | **PATCH** /api/v1/organization/onboarding-state | Update current user onboarding state


# **organizationControllerCompleteOnboarding**
> organizationControllerCompleteOnboarding()

Mark onboarding as complete

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();

try {
    api.organizationControllerCompleteOnboarding();
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerCompleteOnboarding: $e\n');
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

# **organizationControllerGetCountryPresets**
> organizationControllerGetCountryPresets()

Get country presets for organization configuration

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();

try {
    api.organizationControllerGetCountryPresets();
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerGetCountryPresets: $e\n');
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

# **organizationControllerGetCurrentOrganization**
> organizationControllerGetCurrentOrganization()

Get current organization details

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();

try {
    api.organizationControllerGetCurrentOrganization();
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerGetCurrentOrganization: $e\n');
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

# **organizationControllerGetLocales**
> organizationControllerGetLocales()

Get supported locales

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();

try {
    api.organizationControllerGetLocales();
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerGetLocales: $e\n');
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

# **organizationControllerGetOrgMetrics**
> organizationControllerGetOrgMetrics()

Get organization metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();

try {
    api.organizationControllerGetOrgMetrics();
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerGetOrgMetrics: $e\n');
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

# **organizationControllerGetTenantOnboardingStatus**
> organizationControllerGetTenantOnboardingStatus()

Get tenant onboarding status (platform admin)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();

try {
    api.organizationControllerGetTenantOnboardingStatus();
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerGetTenantOnboardingStatus: $e\n');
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

# **organizationControllerGetUserOnboardingState**
> organizationControllerGetUserOnboardingState()

Get current user onboarding state

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();

try {
    api.organizationControllerGetUserOnboardingState();
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerGetUserOnboardingState: $e\n');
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

# **organizationControllerInitializeOrganization**
> organizationControllerInitializeOrganization(initializeOrgDto)

Initialize a new organization

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();
final InitializeOrgDto initializeOrgDto = ; // InitializeOrgDto | 

try {
    api.organizationControllerInitializeOrganization(initializeOrgDto);
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerInitializeOrganization: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **initializeOrgDto** | [**InitializeOrgDto**](InitializeOrgDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **organizationControllerTrackOnboardingEvent**
> organizationControllerTrackOnboardingEvent()

Track an onboarding analytics event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();

try {
    api.organizationControllerTrackOnboardingEvent();
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerTrackOnboardingEvent: $e\n');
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

# **organizationControllerUpdateOnboardingState**
> organizationControllerUpdateOnboardingState(updateOnboardingStateDto)

Update current user onboarding state

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOrganizationApi();
final UpdateOnboardingStateDto updateOnboardingStateDto = ; // UpdateOnboardingStateDto | 

try {
    api.organizationControllerUpdateOnboardingState(updateOnboardingStateDto);
} on DioException catch (e) {
    print('Exception when calling OrganizationApi->organizationControllerUpdateOnboardingState: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **updateOnboardingStateDto** | [**UpdateOnboardingStateDto**](UpdateOnboardingStateDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

