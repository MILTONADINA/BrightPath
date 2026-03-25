# brightpath_api.api.OnboardingApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**onboardingControllerAcceptInvitation**](OnboardingApi.md#onboardingcontrolleracceptinvitation) | **POST** /api/v1/onboarding/invitation/accept | Accept an invitation
[**onboardingControllerCreateInvitation**](OnboardingApi.md#onboardingcontrollercreateinvitation) | **POST** /api/v1/onboarding/invitations | Create an invitation for a new user
[**onboardingControllerGetIncompleteState**](OnboardingApi.md#onboardingcontrollergetincompletestate) | **GET** /api/v1/onboarding/incomplete-state | Get incomplete onboarding state for the current user
[**onboardingControllerGetInvitationByToken**](OnboardingApi.md#onboardingcontrollergetinvitationbytoken) | **GET** /api/v1/onboarding/invitation/{token} | Look up an invitation by token
[**onboardingControllerGetOnboardingState**](OnboardingApi.md#onboardingcontrollergetonboardingstate) | **GET** /api/v1/onboarding/state | Get onboarding state for the current user
[**onboardingControllerGetOnboardingStatus**](OnboardingApi.md#onboardingcontrollergetonboardingstatus) | **GET** /api/v1/onboarding/status | Get onboarding status for the current user
[**onboardingControllerGetProfileStatus**](OnboardingApi.md#onboardingcontrollergetprofilestatus) | **GET** /api/v1/onboarding/profile-status | Check current user profile tenant assignment
[**onboardingControllerSendOtp**](OnboardingApi.md#onboardingcontrollersendotp) | **POST** /api/v1/onboarding/otp/send | Send OTP to an identifier
[**onboardingControllerVerifyOtp**](OnboardingApi.md#onboardingcontrollerverifyotp) | **POST** /api/v1/onboarding/otp/verify | Verify an OTP code


# **onboardingControllerAcceptInvitation**
> onboardingControllerAcceptInvitation()

Accept an invitation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();

try {
    api.onboardingControllerAcceptInvitation();
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerAcceptInvitation: $e\n');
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

# **onboardingControllerCreateInvitation**
> onboardingControllerCreateInvitation()

Create an invitation for a new user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();

try {
    api.onboardingControllerCreateInvitation();
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerCreateInvitation: $e\n');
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

# **onboardingControllerGetIncompleteState**
> onboardingControllerGetIncompleteState()

Get incomplete onboarding state for the current user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();

try {
    api.onboardingControllerGetIncompleteState();
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerGetIncompleteState: $e\n');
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

# **onboardingControllerGetInvitationByToken**
> onboardingControllerGetInvitationByToken(token)

Look up an invitation by token

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();
final String token = token_example; // String | 

try {
    api.onboardingControllerGetInvitationByToken(token);
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerGetInvitationByToken: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **token** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **onboardingControllerGetOnboardingState**
> onboardingControllerGetOnboardingState()

Get onboarding state for the current user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();

try {
    api.onboardingControllerGetOnboardingState();
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerGetOnboardingState: $e\n');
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

# **onboardingControllerGetOnboardingStatus**
> onboardingControllerGetOnboardingStatus()

Get onboarding status for the current user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();

try {
    api.onboardingControllerGetOnboardingStatus();
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerGetOnboardingStatus: $e\n');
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

# **onboardingControllerGetProfileStatus**
> onboardingControllerGetProfileStatus()

Check current user profile tenant assignment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();

try {
    api.onboardingControllerGetProfileStatus();
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerGetProfileStatus: $e\n');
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

# **onboardingControllerSendOtp**
> onboardingControllerSendOtp()

Send OTP to an identifier

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();

try {
    api.onboardingControllerSendOtp();
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerSendOtp: $e\n');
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

# **onboardingControllerVerifyOtp**
> onboardingControllerVerifyOtp()

Verify an OTP code

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOnboardingApi();

try {
    api.onboardingControllerVerifyOtp();
} on DioException catch (e) {
    print('Exception when calling OnboardingApi->onboardingControllerVerifyOtp: $e\n');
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

