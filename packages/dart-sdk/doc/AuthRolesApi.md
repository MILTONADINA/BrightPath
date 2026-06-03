# brightpath_api.api.AuthRolesApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**rolesControllerCheckPermission**](AuthRolesApi.md#rolescontrollercheckpermission) | **POST** /api/v1/auth/roles/permissions/check | Check if a user has a specific permission
[**rolesControllerCreateRoleContext**](AuthRolesApi.md#rolescontrollercreaterolecontext) | **POST** /api/v1/auth/roles/contexts | Create a new role context
[**rolesControllerDeleteRoleContext**](AuthRolesApi.md#rolescontrollerdeleterolecontext) | **DELETE** /api/v1/auth/roles/contexts/{id} | Delete a role context
[**rolesControllerGetAllContexts**](AuthRolesApi.md#rolescontrollergetallcontexts) | **GET** /api/v1/auth/roles/contexts | Get all role contexts for the tenant
[**rolesControllerGetEffectiveRoles**](AuthRolesApi.md#rolescontrollergeteffectiveroles) | **GET** /api/v1/auth/roles/{userId}/effective | Get effective roles for a user
[**rolesControllerGetIdentity**](AuthRolesApi.md#rolescontrollergetidentity) | **GET** /api/v1/auth/roles/identity/{userId} | Get user identity by user ID
[**rolesControllerGetIdentityByUsername**](AuthRolesApi.md#rolescontrollergetidentitybyusername) | **GET** /api/v1/auth/roles/identity/by-username | Look up user identity by username
[**rolesControllerGetUserRoleContexts**](AuthRolesApi.md#rolescontrollergetuserrolecontexts) | **GET** /api/v1/auth/roles/{userId}/contexts | Get all role contexts for a user
[**rolesControllerUpdateRoleContext**](AuthRolesApi.md#rolescontrollerupdaterolecontext) | **PATCH** /api/v1/auth/roles/contexts/{id} | Update a role context


# **rolesControllerCheckPermission**
> rolesControllerCheckPermission()

Check if a user has a specific permission

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();

try {
    api.rolesControllerCheckPermission();
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerCheckPermission: $e\n');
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

# **rolesControllerCreateRoleContext**
> rolesControllerCreateRoleContext()

Create a new role context

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();

try {
    api.rolesControllerCreateRoleContext();
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerCreateRoleContext: $e\n');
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

# **rolesControllerDeleteRoleContext**
> rolesControllerDeleteRoleContext(id)

Delete a role context

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();
final String id = id_example; // String | 

try {
    api.rolesControllerDeleteRoleContext(id);
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerDeleteRoleContext: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **rolesControllerGetAllContexts**
> rolesControllerGetAllContexts()

Get all role contexts for the tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();

try {
    api.rolesControllerGetAllContexts();
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerGetAllContexts: $e\n');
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

# **rolesControllerGetEffectiveRoles**
> rolesControllerGetEffectiveRoles(userId)

Get effective roles for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();
final String userId = userId_example; // String | 

try {
    api.rolesControllerGetEffectiveRoles(userId);
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerGetEffectiveRoles: $e\n');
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

# **rolesControllerGetIdentity**
> rolesControllerGetIdentity(userId)

Get user identity by user ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();
final String userId = userId_example; // String | 

try {
    api.rolesControllerGetIdentity(userId);
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerGetIdentity: $e\n');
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

# **rolesControllerGetIdentityByUsername**
> rolesControllerGetIdentityByUsername(username)

Look up user identity by username

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();
final String username = username_example; // String | 

try {
    api.rolesControllerGetIdentityByUsername(username);
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerGetIdentityByUsername: $e\n');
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

# **rolesControllerGetUserRoleContexts**
> rolesControllerGetUserRoleContexts(userId)

Get all role contexts for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();
final String userId = userId_example; // String | 

try {
    api.rolesControllerGetUserRoleContexts(userId);
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerGetUserRoleContexts: $e\n');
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

# **rolesControllerUpdateRoleContext**
> rolesControllerUpdateRoleContext(id)

Update a role context

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAuthRolesApi();
final String id = id_example; // String | 

try {
    api.rolesControllerUpdateRoleContext(id);
} on DioException catch (e) {
    print('Exception when calling AuthRolesApi->rolesControllerUpdateRoleContext: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

