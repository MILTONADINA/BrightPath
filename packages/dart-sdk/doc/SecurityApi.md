# brightpath_api.api.SecurityApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**securityControllerDisableMfa**](SecurityApi.md#securitycontrollerdisablemfa) | **POST** /api/v1/security/mfa/{userId}/disable | Disable MFA for a user
[**securityControllerEnableMfa**](SecurityApi.md#securitycontrollerenablemfa) | **POST** /api/v1/security/mfa/{userId}/enable | Enable MFA for a user
[**securityControllerGetAuditLogs**](SecurityApi.md#securitycontrollergetauditlogs) | **GET** /api/v1/security/audit-logs | Get recent audit logs
[**securityControllerGetMfaStatus**](SecurityApi.md#securitycontrollergetmfastatus) | **GET** /api/v1/security/mfa/{userId}/status | Get MFA status for a user
[**securityControllerGetSecurityEvents**](SecurityApi.md#securitycontrollergetsecurityevents) | **GET** /api/v1/security/events/{userId} | Get security events for a user
[**securityControllerGetTrustedDevices**](SecurityApi.md#securitycontrollergettrusteddevices) | **GET** /api/v1/security/devices/{userId}/trusted | Get trusted devices for a user
[**securityControllerGetUserSessions**](SecurityApi.md#securitycontrollergetusersessions) | **GET** /api/v1/security/sessions/{userId} | Get active sessions for a user
[**securityControllerLogEvent**](SecurityApi.md#securitycontrollerlogevent) | **POST** /api/v1/security/events | Log a security event
[**securityControllerTerminateOthers**](SecurityApi.md#securitycontrollerterminateothers) | **POST** /api/v1/security/sessions/{userId}/terminate-others | Terminate all other sessions for a user
[**securityControllerTerminateSession**](SecurityApi.md#securitycontrollerterminatesession) | **DELETE** /api/v1/security/sessions/{sessionId} | Terminate a specific session


# **securityControllerDisableMfa**
> securityControllerDisableMfa(userId)

Disable MFA for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final String userId = userId_example; // String | 

try {
    api.securityControllerDisableMfa(userId);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerDisableMfa: $e\n');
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

# **securityControllerEnableMfa**
> securityControllerEnableMfa(userId)

Enable MFA for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final String userId = userId_example; // String | 

try {
    api.securityControllerEnableMfa(userId);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerEnableMfa: $e\n');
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

# **securityControllerGetAuditLogs**
> securityControllerGetAuditLogs(limit)

Get recent audit logs

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final num limit = 8.14; // num | 

try {
    api.securityControllerGetAuditLogs(limit);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerGetAuditLogs: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **securityControllerGetMfaStatus**
> securityControllerGetMfaStatus(userId)

Get MFA status for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final String userId = userId_example; // String | 

try {
    api.securityControllerGetMfaStatus(userId);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerGetMfaStatus: $e\n');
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

# **securityControllerGetSecurityEvents**
> securityControllerGetSecurityEvents(userId, limit)

Get security events for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final String userId = userId_example; // String | 
final num limit = 8.14; // num | 

try {
    api.securityControllerGetSecurityEvents(userId, limit);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerGetSecurityEvents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **userId** | **String**|  | 
 **limit** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **securityControllerGetTrustedDevices**
> securityControllerGetTrustedDevices(userId)

Get trusted devices for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final String userId = userId_example; // String | 

try {
    api.securityControllerGetTrustedDevices(userId);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerGetTrustedDevices: $e\n');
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

# **securityControllerGetUserSessions**
> securityControllerGetUserSessions(userId)

Get active sessions for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final String userId = userId_example; // String | 

try {
    api.securityControllerGetUserSessions(userId);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerGetUserSessions: $e\n');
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

# **securityControllerLogEvent**
> securityControllerLogEvent()

Log a security event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();

try {
    api.securityControllerLogEvent();
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerLogEvent: $e\n');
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

# **securityControllerTerminateOthers**
> securityControllerTerminateOthers(userId)

Terminate all other sessions for a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final String userId = userId_example; // String | 

try {
    api.securityControllerTerminateOthers(userId);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerTerminateOthers: $e\n');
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

# **securityControllerTerminateSession**
> securityControllerTerminateSession(sessionId)

Terminate a specific session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSecurityApi();
final String sessionId = sessionId_example; // String | 

try {
    api.securityControllerTerminateSession(sessionId);
} on DioException catch (e) {
    print('Exception when calling SecurityApi->securityControllerTerminateSession: $e\n');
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

