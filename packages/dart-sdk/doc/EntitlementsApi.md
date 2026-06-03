# brightpath_api.api.EntitlementsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**entitlementsControllerCancelSubscription**](EntitlementsApi.md#entitlementscontrollercancelsubscription) | **POST** /api/v1/entitlements/subscription/cancel | Cancel tenant subscription at period end
[**entitlementsControllerCheckQuota**](EntitlementsApi.md#entitlementscontrollercheckquota) | **GET** /api/v1/entitlements/quota/check | Check if quota is available for a counter
[**entitlementsControllerGetActivePlans**](EntitlementsApi.md#entitlementscontrollergetactiveplans) | **GET** /api/v1/entitlements/plans | Get all active plans from catalog
[**entitlementsControllerGetCurrentUsage**](EntitlementsApi.md#entitlementscontrollergetcurrentusage) | **GET** /api/v1/entitlements/quota/usage | Get current usage for a counter
[**entitlementsControllerGetEntitlementsForTenant**](EntitlementsApi.md#entitlementscontrollergetentitlementsfortenant) | **GET** /api/v1/entitlements/tenant/{tenantId} | Get entitlements for a specific tenant
[**entitlementsControllerGetPlanFeatures**](EntitlementsApi.md#entitlementscontrollergetplanfeatures) | **GET** /api/v1/entitlements/plans/{planId}/features | Get features for a specific plan
[**entitlementsControllerGetTenantEntitlements**](EntitlementsApi.md#entitlementscontrollergettenantentitlements) | **GET** /api/v1/entitlements | Get all entitlements for the current tenant
[**entitlementsControllerGetTenantSubscription**](EntitlementsApi.md#entitlementscontrollergettenantsubscription) | **GET** /api/v1/entitlements/subscription | Get current tenant subscription
[**entitlementsControllerIncrementUsage**](EntitlementsApi.md#entitlementscontrollerincrementusage) | **POST** /api/v1/entitlements/quota/increment | Increment a usage counter
[**entitlementsControllerLogDenial**](EntitlementsApi.md#entitlementscontrollerlogdenial) | **POST** /api/v1/entitlements/denial | Log an entitlement denial
[**entitlementsControllerSubscribeToPlan**](EntitlementsApi.md#entitlementscontrollersubscribetoplan) | **POST** /api/v1/entitlements/subscription | Subscribe tenant to a plan


# **entitlementsControllerCancelSubscription**
> entitlementsControllerCancelSubscription()

Cancel tenant subscription at period end

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();

try {
    api.entitlementsControllerCancelSubscription();
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerCancelSubscription: $e\n');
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

# **entitlementsControllerCheckQuota**
> entitlementsControllerCheckQuota(counterKey, increment)

Check if quota is available for a counter

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();
final String counterKey = counterKey_example; // String | 
final String increment = increment_example; // String | 

try {
    api.entitlementsControllerCheckQuota(counterKey, increment);
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerCheckQuota: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **counterKey** | **String**|  | 
 **increment** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **entitlementsControllerGetActivePlans**
> entitlementsControllerGetActivePlans()

Get all active plans from catalog

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();

try {
    api.entitlementsControllerGetActivePlans();
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerGetActivePlans: $e\n');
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

# **entitlementsControllerGetCurrentUsage**
> entitlementsControllerGetCurrentUsage(counterKey)

Get current usage for a counter

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();
final String counterKey = counterKey_example; // String | 

try {
    api.entitlementsControllerGetCurrentUsage(counterKey);
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerGetCurrentUsage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **counterKey** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **entitlementsControllerGetEntitlementsForTenant**
> entitlementsControllerGetEntitlementsForTenant(tenantId)

Get entitlements for a specific tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();
final String tenantId = tenantId_example; // String | 

try {
    api.entitlementsControllerGetEntitlementsForTenant(tenantId);
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerGetEntitlementsForTenant: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **entitlementsControllerGetPlanFeatures**
> entitlementsControllerGetPlanFeatures(planId)

Get features for a specific plan

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();
final String planId = planId_example; // String | 

try {
    api.entitlementsControllerGetPlanFeatures(planId);
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerGetPlanFeatures: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **planId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **entitlementsControllerGetTenantEntitlements**
> entitlementsControllerGetTenantEntitlements()

Get all entitlements for the current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();

try {
    api.entitlementsControllerGetTenantEntitlements();
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerGetTenantEntitlements: $e\n');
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

# **entitlementsControllerGetTenantSubscription**
> entitlementsControllerGetTenantSubscription()

Get current tenant subscription

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();

try {
    api.entitlementsControllerGetTenantSubscription();
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerGetTenantSubscription: $e\n');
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

# **entitlementsControllerIncrementUsage**
> entitlementsControllerIncrementUsage()

Increment a usage counter

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();

try {
    api.entitlementsControllerIncrementUsage();
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerIncrementUsage: $e\n');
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

# **entitlementsControllerLogDenial**
> entitlementsControllerLogDenial()

Log an entitlement denial

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();

try {
    api.entitlementsControllerLogDenial();
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerLogDenial: $e\n');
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

# **entitlementsControllerSubscribeToPlan**
> entitlementsControllerSubscribeToPlan()

Subscribe tenant to a plan

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getEntitlementsApi();

try {
    api.entitlementsControllerSubscribeToPlan();
} on DioException catch (e) {
    print('Exception when calling EntitlementsApi->entitlementsControllerSubscribeToPlan: $e\n');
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

