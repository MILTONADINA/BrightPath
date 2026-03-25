# brightpath_api.api.FinanceBillingApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**billingControllerCheckRateLimit**](FinanceBillingApi.md#billingcontrollercheckratelimit) | **POST** /api/v1/billing/rate-limit/check | Check if an operation is within its rate limit
[**billingControllerGetCurrentUsage**](FinanceBillingApi.md#billingcontrollergetcurrentusage) | **GET** /api/v1/billing/usage/current | Get current usage for a feature
[**billingControllerGetUsageStats**](FinanceBillingApi.md#billingcontrollergetusagestats) | **GET** /api/v1/billing/usage/stats | Get usage statistics for an operation
[**billingControllerGetUsageSummary**](FinanceBillingApi.md#billingcontrollergetusagesummary) | **GET** /api/v1/billing/usage/summary | Get usage summary for the current tenant
[**billingControllerIncrementUsage**](FinanceBillingApi.md#billingcontrollerincrementusage) | **POST** /api/v1/billing/usage/increment | Increment a usage counter for a feature
[**billingControllerRecordUsage**](FinanceBillingApi.md#billingcontrollerrecordusage) | **POST** /api/v1/billing/usage/record | Record usage after completing an operation


# **billingControllerCheckRateLimit**
> billingControllerCheckRateLimit(checkRateLimitDto)

Check if an operation is within its rate limit

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceBillingApi();
final CheckRateLimitDto checkRateLimitDto = ; // CheckRateLimitDto | 

try {
    api.billingControllerCheckRateLimit(checkRateLimitDto);
} on DioException catch (e) {
    print('Exception when calling FinanceBillingApi->billingControllerCheckRateLimit: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **checkRateLimitDto** | [**CheckRateLimitDto**](CheckRateLimitDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **billingControllerGetCurrentUsage**
> billingControllerGetCurrentUsage(tenantId, featureKey)

Get current usage for a feature

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceBillingApi();
final String tenantId = tenantId_example; // String | 
final String featureKey = featureKey_example; // String | 

try {
    api.billingControllerGetCurrentUsage(tenantId, featureKey);
} on DioException catch (e) {
    print('Exception when calling FinanceBillingApi->billingControllerGetCurrentUsage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **tenantId** | **String**|  | 
 **featureKey** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **billingControllerGetUsageStats**
> billingControllerGetUsageStats(operation)

Get usage statistics for an operation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceBillingApi();
final String operation = operation_example; // String | 

try {
    api.billingControllerGetUsageStats(operation);
} on DioException catch (e) {
    print('Exception when calling FinanceBillingApi->billingControllerGetUsageStats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **operation** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **billingControllerGetUsageSummary**
> billingControllerGetUsageSummary(tenantId)

Get usage summary for the current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceBillingApi();
final String tenantId = tenantId_example; // String | 

try {
    api.billingControllerGetUsageSummary(tenantId);
} on DioException catch (e) {
    print('Exception when calling FinanceBillingApi->billingControllerGetUsageSummary: $e\n');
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

# **billingControllerIncrementUsage**
> billingControllerIncrementUsage(incrementUsageDto)

Increment a usage counter for a feature

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceBillingApi();
final IncrementUsageDto incrementUsageDto = ; // IncrementUsageDto | 

try {
    api.billingControllerIncrementUsage(incrementUsageDto);
} on DioException catch (e) {
    print('Exception when calling FinanceBillingApi->billingControllerIncrementUsage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **incrementUsageDto** | [**IncrementUsageDto**](IncrementUsageDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **billingControllerRecordUsage**
> billingControllerRecordUsage(recordUsageDto)

Record usage after completing an operation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceBillingApi();
final RecordUsageDto recordUsageDto = ; // RecordUsageDto | 

try {
    api.billingControllerRecordUsage(recordUsageDto);
} on DioException catch (e) {
    print('Exception when calling FinanceBillingApi->billingControllerRecordUsage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **recordUsageDto** | [**RecordUsageDto**](RecordUsageDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

