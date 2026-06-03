# brightpath_api.api.AuthApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**authControllerCheckPermission**](AuthApi.md#authcontrollercheckpermission) | **POST** /api/v1/auth/permissions/check | Check user permission
[**authControllerCheckUsernameExists**](AuthApi.md#authcontrollercheckusernameexists) | **GET** /api/v1/auth/username/exists | Check if a username exists
[**authControllerDevAssignRole**](AuthApi.md#authcontrollerdevassignrole) | **POST** /api/v1/auth/dev/assign-role | [DEV] Self-assign a role
[**authControllerEndImpersonation**](AuthApi.md#authcontrollerendimpersonation) | **POST** /api/v1/auth/impersonation/{sessionId}/end | End impersonation session
[**authControllerGetCurrentUserRoles**](AuthApi.md#authcontrollergetcurrentuserroles) | **GET** /api/v1/auth/roles | Get current user roles
[**authControllerGetIdentityById**](AuthApi.md#authcontrollergetidentitybyid) | **GET** /api/v1/auth/identity/{userId} | Get identity by user ID
[**authControllerGetIdentityByUsername**](AuthApi.md#authcontrollergetidentitybyusername) | **GET** /api/v1/auth/identity/by-username | Get identity by username
[**authControllerLogImpersonationAction**](AuthApi.md#authcontrollerlogimpersonationaction) | **POST** /api/v1/auth/impersonation/{sessionId}/log-action | Log an action during impersonation
[**authControllerLookupEmailByUsername**](AuthApi.md#authcontrollerlookupemailbyusername) | **POST** /api/v1/auth/username/lookup-email | Look up email by username (public)
[**authControllerSetUsername**](AuthApi.md#authcontrollersetusername) | **POST** /api/v1/auth/identity/set-username | Set username for a user
[**authControllerStartImpersonation**](AuthApi.md#authcontrollerstartimpersonation) | **POST** /api/v1/auth/impersonation/start | Start impersonation session
[**authControllerTriggerReauth**](AuthApi.md#authcontrollertriggerreauth) | **POST** /api/v1/auth/identity/{userId}/reauth | Trigger re-authentication for a user
[**authControllerUpdateSessionSettings**](AuthApi.md#authcontrollerupdatesessionsettings) | **PATCH** /api/v1/auth/session-settings | Update session settings for tenant
[**authControllerValidateUsername**](AuthApi.md#authcontrollervalidateusername) | **POST** /api/v1/auth/username/validate | Validate a username format and availability


# **authControllerCheckPermission**
> authControllerCheckPermission()

Check user permission

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();

try {
    api.authControllerCheckPermission();
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerCheckPermission: $e\n');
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

# **authControllerCheckUsernameExists**
> authControllerCheckUsernameExists(username)

Check if a username exists

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();
final String username = username_example; // String | 

try {
    api.authControllerCheckUsernameExists(username);
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerCheckUsernameExists: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **username** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **authControllerDevAssignRole**
> authControllerDevAssignRole()

[DEV] Self-assign a role

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();

try {
    api.authControllerDevAssignRole();
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerDevAssignRole: $e\n');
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

# **authControllerEndImpersonation**
> authControllerEndImpersonation(sessionId)

End impersonation session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();
final String sessionId = sessionId_example; // String | 

try {
    api.authControllerEndImpersonation(sessionId);
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerEndImpersonation: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **sessionId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **authControllerGetCurrentUserRoles**
> authControllerGetCurrentUserRoles()

Get current user roles

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();

try {
    api.authControllerGetCurrentUserRoles();
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerGetCurrentUserRoles: $e\n');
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

# **authControllerGetIdentityById**
> authControllerGetIdentityById(userId)

Get identity by user ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();
final String userId = userId_example; // String | 

try {
    api.authControllerGetIdentityById(userId);
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerGetIdentityById: $e\n');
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

# **authControllerGetIdentityByUsername**
> authControllerGetIdentityByUsername(username)

Get identity by username

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();
final String username = username_example; // String | 

try {
    api.authControllerGetIdentityByUsername(username);
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerGetIdentityByUsername: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **username** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **authControllerLogImpersonationAction**
> authControllerLogImpersonationAction(sessionId)

Log an action during impersonation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();
final String sessionId = sessionId_example; // String | 

try {
    api.authControllerLogImpersonationAction(sessionId);
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerLogImpersonationAction: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **sessionId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **authControllerLookupEmailByUsername**
> authControllerLookupEmailByUsername()

Look up email by username (public)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();

try {
    api.authControllerLookupEmailByUsername();
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerLookupEmailByUsername: $e\n');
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

# **authControllerSetUsername**
> authControllerSetUsername()

Set username for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();

try {
    api.authControllerSetUsername();
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerSetUsername: $e\n');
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

# **authControllerStartImpersonation**
> authControllerStartImpersonation()

Start impersonation session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();

try {
    api.authControllerStartImpersonation();
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerStartImpersonation: $e\n');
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

# **authControllerTriggerReauth**
> authControllerTriggerReauth(userId)

Trigger re-authentication for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();
final String userId = userId_example; // String | 

try {
    api.authControllerTriggerReauth(userId);
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerTriggerReauth: $e\n');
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

# **authControllerUpdateSessionSettings**
> authControllerUpdateSessionSettings()

Update session settings for tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();

try {
    api.authControllerUpdateSessionSettings();
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerUpdateSessionSettings: $e\n');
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

# **authControllerValidateUsername**
> authControllerValidateUsername()

Validate a username format and availability

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthApi();

try {
    api.authControllerValidateUsername();
} on DioException catch (e) {
    print('Exception when calling AuthApi->authControllerValidateUsername: $e\n');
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

