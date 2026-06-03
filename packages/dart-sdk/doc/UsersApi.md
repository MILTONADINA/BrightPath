# brightpath_api.api.UsersApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**usersControllerCreate**](UsersApi.md#userscontrollercreate) | **POST** /api/v1/users | Create a new user profile
[**usersControllerFindAll**](UsersApi.md#userscontrollerfindall) | **GET** /api/v1/users | List all users
[**usersControllerFindOne**](UsersApi.md#userscontrollerfindone) | **GET** /api/v1/users/{id} | Get a user by ID
[**usersControllerGetAccessibilityPreferences**](UsersApi.md#userscontrollergetaccessibilitypreferences) | **GET** /api/v1/users/accessibility | Get accessibility preferences
[**usersControllerGetLocalePreference**](UsersApi.md#userscontrollergetlocalepreference) | **GET** /api/v1/users/{id}/locale-preference | Get locale preference for a user
[**usersControllerGetMyProfile**](UsersApi.md#userscontrollergetmyprofile) | **GET** /api/v1/users/me/profile | Get current user profile
[**usersControllerGetPasswordStatus**](UsersApi.md#userscontrollergetpasswordstatus) | **GET** /api/v1/users/me/password-status | Check if user must change their password
[**usersControllerGetProfilesWithRoles**](UsersApi.md#userscontrollergetprofileswithroles) | **GET** /api/v1/users/profiles-with-roles | List all user profiles with roles for the tenant
[**usersControllerMarkOnboardingComplete**](UsersApi.md#userscontrollermarkonboardingcomplete) | **POST** /api/v1/users/me/onboarding-complete | Mark onboarding as complete for the current user
[**usersControllerMarkPasswordChanged**](UsersApi.md#userscontrollermarkpasswordchanged) | **POST** /api/v1/users/me/password-changed | Acknowledge password change
[**usersControllerRemove**](UsersApi.md#userscontrollerremove) | **DELETE** /api/v1/users/{id} | Delete a user by ID
[**usersControllerUpdate**](UsersApi.md#userscontrollerupdate) | **PATCH** /api/v1/users/{id} | Update a user by ID
[**usersControllerUpdateAccessibilityPreferences**](UsersApi.md#userscontrollerupdateaccessibilitypreferences) | **POST** /api/v1/users/accessibility | Update accessibility preferences
[**usersControllerUpdateMyConsents**](UsersApi.md#userscontrollerupdatemyconsents) | **PATCH** /api/v1/users/me/consents | Update current user consent preferences
[**usersControllerUpdateMyProfile**](UsersApi.md#userscontrollerupdatemyprofile) | **PATCH** /api/v1/users/me/profile | Update current user profile


# **usersControllerCreate**
> usersControllerCreate()

Create a new user profile

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerCreate();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerCreate: $e\n');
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

# **usersControllerFindAll**
> usersControllerFindAll()

List all users

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerFindAll();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerFindAll: $e\n');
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

# **usersControllerFindOne**
> usersControllerFindOne(id)

Get a user by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();
final String id = id_example; // String | User UUID

try {
    api.usersControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerFindOne: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**| User UUID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **usersControllerGetAccessibilityPreferences**
> usersControllerGetAccessibilityPreferences()

Get accessibility preferences

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerGetAccessibilityPreferences();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerGetAccessibilityPreferences: $e\n');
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

# **usersControllerGetLocalePreference**
> usersControllerGetLocalePreference(id)

Get locale preference for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();
final String id = id_example; // String | User UUID

try {
    api.usersControllerGetLocalePreference(id);
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerGetLocalePreference: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**| User UUID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **usersControllerGetMyProfile**
> usersControllerGetMyProfile()

Get current user profile

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerGetMyProfile();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerGetMyProfile: $e\n');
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

# **usersControllerGetPasswordStatus**
> usersControllerGetPasswordStatus()

Check if user must change their password

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerGetPasswordStatus();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerGetPasswordStatus: $e\n');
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

# **usersControllerGetProfilesWithRoles**
> usersControllerGetProfilesWithRoles()

List all user profiles with roles for the tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerGetProfilesWithRoles();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerGetProfilesWithRoles: $e\n');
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

# **usersControllerMarkOnboardingComplete**
> usersControllerMarkOnboardingComplete()

Mark onboarding as complete for the current user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerMarkOnboardingComplete();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerMarkOnboardingComplete: $e\n');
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

# **usersControllerMarkPasswordChanged**
> usersControllerMarkPasswordChanged()

Acknowledge password change

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerMarkPasswordChanged();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerMarkPasswordChanged: $e\n');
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

# **usersControllerRemove**
> usersControllerRemove(id)

Delete a user by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();
final String id = id_example; // String | User UUID

try {
    api.usersControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerRemove: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**| User UUID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **usersControllerUpdate**
> usersControllerUpdate(id)

Update a user by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();
final String id = id_example; // String | User UUID

try {
    api.usersControllerUpdate(id);
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerUpdate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**| User UUID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **usersControllerUpdateAccessibilityPreferences**
> usersControllerUpdateAccessibilityPreferences()

Update accessibility preferences

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerUpdateAccessibilityPreferences();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerUpdateAccessibilityPreferences: $e\n');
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

# **usersControllerUpdateMyConsents**
> usersControllerUpdateMyConsents()

Update current user consent preferences

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();

try {
    api.usersControllerUpdateMyConsents();
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerUpdateMyConsents: $e\n');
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

# **usersControllerUpdateMyProfile**
> usersControllerUpdateMyProfile(updateProfileDto)

Update current user profile

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUsersApi();
final UpdateProfileDto updateProfileDto = ; // UpdateProfileDto | 

try {
    api.usersControllerUpdateMyProfile(updateProfileDto);
} on DioException catch (e) {
    print('Exception when calling UsersApi->usersControllerUpdateMyProfile: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **updateProfileDto** | [**UpdateProfileDto**](UpdateProfileDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

