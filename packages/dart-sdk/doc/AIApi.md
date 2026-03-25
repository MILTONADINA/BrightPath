# brightpath_api.api.AIApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**aiControllerEnsureSettings**](AIApi.md#aicontrollerensuresettings) | **GET** /api/v1/ai/settings/ensure | Ensure AI settings exist for current tenant
[**aiControllerGenerateHomework**](AIApi.md#aicontrollergeneratehomework) | **POST** /api/v1/ai/generate-homework | Generate AI-powered homework
[**aiControllerGetSettings**](AIApi.md#aicontrollergetsettings) | **GET** /api/v1/ai/settings | Get AI settings for current tenant
[**aiControllerSuggestMessage**](AIApi.md#aicontrollersuggestmessage) | **POST** /api/v1/ai/suggest-message | Generate an AI-suggested message
[**aiControllerTranslate**](AIApi.md#aicontrollertranslate) | **POST** /api/v1/ai/translate | Translate text between languages
[**aiControllerUpdateSettings**](AIApi.md#aicontrollerupdatesettings) | **PATCH** /api/v1/ai/settings | Update AI settings


# **aiControllerEnsureSettings**
> aiControllerEnsureSettings()

Ensure AI settings exist for current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAIApi();

try {
    api.aiControllerEnsureSettings();
} on DioException catch (e) {
    print('Exception when calling AIApi->aiControllerEnsureSettings: $e\n');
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

# **aiControllerGenerateHomework**
> aiControllerGenerateHomework()

Generate AI-powered homework

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAIApi();

try {
    api.aiControllerGenerateHomework();
} on DioException catch (e) {
    print('Exception when calling AIApi->aiControllerGenerateHomework: $e\n');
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

# **aiControllerGetSettings**
> aiControllerGetSettings()

Get AI settings for current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAIApi();

try {
    api.aiControllerGetSettings();
} on DioException catch (e) {
    print('Exception when calling AIApi->aiControllerGetSettings: $e\n');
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

# **aiControllerSuggestMessage**
> aiControllerSuggestMessage()

Generate an AI-suggested message

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAIApi();

try {
    api.aiControllerSuggestMessage();
} on DioException catch (e) {
    print('Exception when calling AIApi->aiControllerSuggestMessage: $e\n');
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

# **aiControllerTranslate**
> aiControllerTranslate()

Translate text between languages

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAIApi();

try {
    api.aiControllerTranslate();
} on DioException catch (e) {
    print('Exception when calling AIApi->aiControllerTranslate: $e\n');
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

# **aiControllerUpdateSettings**
> aiControllerUpdateSettings()

Update AI settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAIApi();

try {
    api.aiControllerUpdateSettings();
} on DioException catch (e) {
    print('Exception when calling AIApi->aiControllerUpdateSettings: $e\n');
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

