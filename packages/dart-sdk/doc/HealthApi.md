# brightpath_api.api.HealthApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**appControllerGetHealthDb**](HealthApi.md#appcontrollergethealthdb) | **GET** /api/v1/health/db | Deep health check with database connectivity
[**appControllerGetHello**](HealthApi.md#appcontrollergethello) | **GET** /api/v1 | Root endpoint
[**healthControllerCheckDataIntegrity**](HealthApi.md#healthcontrollercheckdataintegrity) | **GET** /api/v1/health/data-integrity | Check data integrity
[**healthControllerCheckIntegrations**](HealthApi.md#healthcontrollercheckintegrations) | **GET** /api/v1/health/integrations | Check integration readiness
[**healthControllerCheckPerformance**](HealthApi.md#healthcontrollercheckperformance) | **GET** /api/v1/health/performance | Check query performance
[**healthControllerCheckRlsPolicies**](HealthApi.md#healthcontrollercheckrlspolicies) | **GET** /api/v1/health/rls-check | Check RLS policy status
[**healthControllerCheckSecurity**](HealthApi.md#healthcontrollerchecksecurity) | **GET** /api/v1/health/security | Check security settings
[**healthControllerGetDatabaseConnectivity**](HealthApi.md#healthcontrollergetdatabaseconnectivity) | **GET** /api/v1/health/database/connectivity | Database connectivity check
[**healthControllerGetDatabaseHealth**](HealthApi.md#healthcontrollergetdatabasehealth) | **GET** /api/v1/health/database | Full database health check
[**healthControllerGetHealth**](HealthApi.md#healthcontrollergethealth) | **GET** /api/v1/health | Basic health check


# **appControllerGetHealthDb**
> appControllerGetHealthDb()

Deep health check with database connectivity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.appControllerGetHealthDb();
} on DioException catch (e) {
    print('Exception when calling HealthApi->appControllerGetHealthDb: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **appControllerGetHello**
> appControllerGetHello()

Root endpoint

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.appControllerGetHello();
} on DioException catch (e) {
    print('Exception when calling HealthApi->appControllerGetHello: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **healthControllerCheckDataIntegrity**
> healthControllerCheckDataIntegrity()

Check data integrity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.healthControllerCheckDataIntegrity();
} on DioException catch (e) {
    print('Exception when calling HealthApi->healthControllerCheckDataIntegrity: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **healthControllerCheckIntegrations**
> healthControllerCheckIntegrations()

Check integration readiness

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.healthControllerCheckIntegrations();
} on DioException catch (e) {
    print('Exception when calling HealthApi->healthControllerCheckIntegrations: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **healthControllerCheckPerformance**
> healthControllerCheckPerformance()

Check query performance

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.healthControllerCheckPerformance();
} on DioException catch (e) {
    print('Exception when calling HealthApi->healthControllerCheckPerformance: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **healthControllerCheckRlsPolicies**
> healthControllerCheckRlsPolicies()

Check RLS policy status

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.healthControllerCheckRlsPolicies();
} on DioException catch (e) {
    print('Exception when calling HealthApi->healthControllerCheckRlsPolicies: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **healthControllerCheckSecurity**
> healthControllerCheckSecurity()

Check security settings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.healthControllerCheckSecurity();
} on DioException catch (e) {
    print('Exception when calling HealthApi->healthControllerCheckSecurity: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **healthControllerGetDatabaseConnectivity**
> healthControllerGetDatabaseConnectivity()

Database connectivity check

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.healthControllerGetDatabaseConnectivity();
} on DioException catch (e) {
    print('Exception when calling HealthApi->healthControllerGetDatabaseConnectivity: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **healthControllerGetDatabaseHealth**
> healthControllerGetDatabaseHealth()

Full database health check

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.healthControllerGetDatabaseHealth();
} on DioException catch (e) {
    print('Exception when calling HealthApi->healthControllerGetDatabaseHealth: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **healthControllerGetHealth**
> healthControllerGetHealth()

Basic health check

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHealthApi();

try {
    api.healthControllerGetHealth();
} on DioException catch (e) {
    print('Exception when calling HealthApi->healthControllerGetHealth: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

No authorization required

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

