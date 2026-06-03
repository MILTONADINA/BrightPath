# brightpath_api.api.SettingsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**settingsControllerFindAISettings**](SettingsApi.md#settingscontrollerfindaisettings) | **GET** /api/v1/settings/ai | Get AI settings
[**settingsControllerFindAcademicYears**](SettingsApi.md#settingscontrollerfindacademicyears) | **GET** /api/v1/settings/academic-years | List academic years
[**settingsControllerFindAdmissionNumberSettings**](SettingsApi.md#settingscontrollerfindadmissionnumbersettings) | **GET** /api/v1/settings/admission-numbers | Get admission number settings
[**settingsControllerFindAllCountries**](SettingsApi.md#settingscontrollerfindallcountries) | **GET** /api/v1/settings/countries | List all country presets (public)
[**settingsControllerFindAllTenants**](SettingsApi.md#settingscontrollerfindalltenants) | **GET** /api/v1/settings/tenants | List all tenants
[**settingsControllerFindAuditLogs**](SettingsApi.md#settingscontrollerfindauditlogs) | **GET** /api/v1/settings/audit-logs | Get audit logs
[**settingsControllerFindMpesaSettings**](SettingsApi.md#settingscontrollerfindmpesasettings) | **GET** /api/v1/settings/integrations/mpesa | Get M-Pesa integration settings
[**settingsControllerFindSecurityLogs**](SettingsApi.md#settingscontrollerfindsecuritylogs) | **GET** /api/v1/settings/security-logs | Get security audit logs
[**settingsControllerFindSmsSettings**](SettingsApi.md#settingscontrollerfindsmssettings) | **GET** /api/v1/settings/integrations/sms | Get SMS integration settings
[**settingsControllerFindWhatsappSettings**](SettingsApi.md#settingscontrollerfindwhatsappsettings) | **GET** /api/v1/settings/integrations/whatsapp | Get WhatsApp integration settings
[**settingsControllerGetNextAdmissionNumber**](SettingsApi.md#settingscontrollergetnextadmissionnumber) | **GET** /api/v1/settings/admission-numbers/next | Get the next admission number
[**settingsControllerUpsertAISettings**](SettingsApi.md#settingscontrollerupsertaisettings) | **POST** /api/v1/settings/ai | Create or update AI settings
[**settingsControllerUpsertAdmissionNumberSettings**](SettingsApi.md#settingscontrollerupsertadmissionnumbersettings) | **POST** /api/v1/settings/admission-numbers | Create or update admission number settings
[**settingsControllerUpsertMpesaSettings**](SettingsApi.md#settingscontrollerupsertmpesasettings) | **POST** /api/v1/settings/integrations/mpesa | Create or update M-Pesa integration settings
[**settingsControllerUpsertSmsSettings**](SettingsApi.md#settingscontrollerupsertsmssettings) | **POST** /api/v1/settings/integrations/sms | Create or update SMS integration settings
[**settingsControllerUpsertWhatsappSettings**](SettingsApi.md#settingscontrollerupsertwhatsappsettings) | **POST** /api/v1/settings/integrations/whatsapp | Create or update WhatsApp integration settings


# **settingsControllerFindAISettings**
> settingsControllerFindAISettings(feature)

Get AI settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();
final String feature = feature_example; // String | 

try {
    api.settingsControllerFindAISettings(feature);
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindAISettings: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **feature** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **settingsControllerFindAcademicYears**
> settingsControllerFindAcademicYears()

List academic years

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerFindAcademicYears();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindAcademicYears: $e\n');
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

# **settingsControllerFindAdmissionNumberSettings**
> settingsControllerFindAdmissionNumberSettings()

Get admission number settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerFindAdmissionNumberSettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindAdmissionNumberSettings: $e\n');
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

# **settingsControllerFindAllCountries**
> settingsControllerFindAllCountries()

List all country presets (public)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerFindAllCountries();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindAllCountries: $e\n');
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

# **settingsControllerFindAllTenants**
> settingsControllerFindAllTenants()

List all tenants

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerFindAllTenants();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindAllTenants: $e\n');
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

# **settingsControllerFindAuditLogs**
> settingsControllerFindAuditLogs(limit)

Get audit logs

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();
final String limit = limit_example; // String | 

try {
    api.settingsControllerFindAuditLogs(limit);
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindAuditLogs: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **settingsControllerFindMpesaSettings**
> settingsControllerFindMpesaSettings()

Get M-Pesa integration settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerFindMpesaSettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindMpesaSettings: $e\n');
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

# **settingsControllerFindSecurityLogs**
> settingsControllerFindSecurityLogs(limit)

Get security audit logs

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();
final String limit = limit_example; // String | 

try {
    api.settingsControllerFindSecurityLogs(limit);
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindSecurityLogs: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **settingsControllerFindSmsSettings**
> settingsControllerFindSmsSettings()

Get SMS integration settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerFindSmsSettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindSmsSettings: $e\n');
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

# **settingsControllerFindWhatsappSettings**
> settingsControllerFindWhatsappSettings()

Get WhatsApp integration settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerFindWhatsappSettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerFindWhatsappSettings: $e\n');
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

# **settingsControllerGetNextAdmissionNumber**
> settingsControllerGetNextAdmissionNumber()

Get the next admission number

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerGetNextAdmissionNumber();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerGetNextAdmissionNumber: $e\n');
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

# **settingsControllerUpsertAISettings**
> settingsControllerUpsertAISettings()

Create or update AI settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerUpsertAISettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerUpsertAISettings: $e\n');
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

# **settingsControllerUpsertAdmissionNumberSettings**
> settingsControllerUpsertAdmissionNumberSettings()

Create or update admission number settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerUpsertAdmissionNumberSettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerUpsertAdmissionNumberSettings: $e\n');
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

# **settingsControllerUpsertMpesaSettings**
> settingsControllerUpsertMpesaSettings()

Create or update M-Pesa integration settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerUpsertMpesaSettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerUpsertMpesaSettings: $e\n');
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

# **settingsControllerUpsertSmsSettings**
> settingsControllerUpsertSmsSettings()

Create or update SMS integration settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerUpsertSmsSettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerUpsertSmsSettings: $e\n');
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

# **settingsControllerUpsertWhatsappSettings**
> settingsControllerUpsertWhatsappSettings()

Create or update WhatsApp integration settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getSettingsApi();

try {
    api.settingsControllerUpsertWhatsappSettings();
} on DioException catch (e) {
    print('Exception when calling SettingsApi->settingsControllerUpsertWhatsappSettings: $e\n');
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

