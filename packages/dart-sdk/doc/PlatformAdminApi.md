# brightpath_api.api.PlatformAdminApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**platformControllerCreatePolicy**](PlatformAdminApi.md#platformcontrollercreatepolicy) | **POST** /api/v1/platform/policies | Create a policy
[**platformControllerDeletePolicy**](PlatformAdminApi.md#platformcontrollerdeletepolicy) | **DELETE** /api/v1/platform/policies/{id} | Delete a policy
[**platformControllerGetAllPlans**](PlatformAdminApi.md#platformcontrollergetallplans) | **GET** /api/v1/platform/plans | Get all subscription plans
[**platformControllerGetApiKeys**](PlatformAdminApi.md#platformcontrollergetapikeys) | **GET** /api/v1/platform/api-keys | Get API keys
[**platformControllerGetAuditLogs**](PlatformAdminApi.md#platformcontrollergetauditlogs) | **GET** /api/v1/platform/audit-logs | Get platform audit logs
[**platformControllerGetDeployments**](PlatformAdminApi.md#platformcontrollergetdeployments) | **GET** /api/v1/platform/deployments | Get deployment status and history
[**platformControllerGetLiveActivityFeed**](PlatformAdminApi.md#platformcontrollergetliveactivityfeed) | **GET** /api/v1/platform/system/activity | Get live activity feed
[**platformControllerGetMaintenanceConfig**](PlatformAdminApi.md#platformcontrollergetmaintenanceconfig) | **GET** /api/v1/platform/maintenance | Get maintenance configuration
[**platformControllerGetPaymentIssues**](PlatformAdminApi.md#platformcontrollergetpaymentissues) | **GET** /api/v1/platform/payment-issues | Get payment issues
[**platformControllerGetPlatformMetrics**](PlatformAdminApi.md#platformcontrollergetplatformmetrics) | **GET** /api/v1/platform/metrics | Get platform metrics
[**platformControllerGetPlatformRevenue**](PlatformAdminApi.md#platformcontrollergetplatformrevenue) | **GET** /api/v1/platform/revenue | Get platform revenue data
[**platformControllerGetPlatformStats**](PlatformAdminApi.md#platformcontrollergetplatformstats) | **GET** /api/v1/platform/stats | Get platform-wide statistics
[**platformControllerGetPolicies**](PlatformAdminApi.md#platformcontrollergetpolicies) | **GET** /api/v1/platform/policies | Get policy templates
[**platformControllerGetQuotaBreaches**](PlatformAdminApi.md#platformcontrollergetquotabreaches) | **GET** /api/v1/platform/quota-breaches | Get quota breaches
[**platformControllerGetRateLimitConfigs**](PlatformAdminApi.md#platformcontrollergetratelimitconfigs) | **GET** /api/v1/platform/rate-limits | Get rate limit configurations
[**platformControllerGetScheduledJobs**](PlatformAdminApi.md#platformcontrollergetscheduledjobs) | **GET** /api/v1/platform/scheduled-jobs | List scheduled jobs
[**platformControllerGetSecurityAuditLogs**](PlatformAdminApi.md#platformcontrollergetsecurityauditlogs) | **GET** /api/v1/platform/audit-logs/security | Get security audit logs
[**platformControllerGetSupportTickets**](PlatformAdminApi.md#platformcontrollergetsupporttickets) | **GET** /api/v1/platform/support-tickets | List support tickets
[**platformControllerGetSystemHealth**](PlatformAdminApi.md#platformcontrollergetsystemhealth) | **GET** /api/v1/platform/system/health | Get system health status
[**platformControllerGetTenantAnalytics**](PlatformAdminApi.md#platformcontrollergettenantanalytics) | **GET** /api/v1/platform/tenants/{id}/analytics | Get analytics for a specific tenant
[**platformControllerGetTenantById**](PlatformAdminApi.md#platformcontrollergettenantbyid) | **GET** /api/v1/platform/tenants/{id} | Get tenant by ID
[**platformControllerGetTenantSubscription**](PlatformAdminApi.md#platformcontrollergettenantsubscription) | **GET** /api/v1/platform/tenants/{tenantId}/subscription | Get subscription for a tenant
[**platformControllerGetTenants**](PlatformAdminApi.md#platformcontrollergettenants) | **GET** /api/v1/platform/tenants | List all tenants
[**platformControllerGetTransferRequests**](PlatformAdminApi.md#platformcontrollergettransferrequests) | **GET** /api/v1/platform/transfer-requests | List principal transfer requests
[**platformControllerReviewTransferRequest**](PlatformAdminApi.md#platformcontrollerreviewtransferrequest) | **POST** /api/v1/platform/transfer-requests/{id}/review | Review a transfer request
[**platformControllerSaveApiKeys**](PlatformAdminApi.md#platformcontrollersaveapikeys) | **PUT** /api/v1/platform/api-keys | Save API keys
[**platformControllerSaveMaintenanceConfig**](PlatformAdminApi.md#platformcontrollersavemaintenanceconfig) | **PUT** /api/v1/platform/maintenance | Save maintenance configuration
[**platformControllerUpdatePolicy**](PlatformAdminApi.md#platformcontrollerupdatepolicy) | **PATCH** /api/v1/platform/policies/{id} | Update a policy
[**platformControllerUpdateScheduledJob**](PlatformAdminApi.md#platformcontrollerupdatescheduledjob) | **PATCH** /api/v1/platform/scheduled-jobs/{id} | Update a scheduled job
[**platformControllerUpdateSupportTicket**](PlatformAdminApi.md#platformcontrollerupdatesupportticket) | **PATCH** /api/v1/platform/support-tickets/{id} | Update a support ticket
[**platformControllerUpdateTenant**](PlatformAdminApi.md#platformcontrollerupdatetenant) | **PATCH** /api/v1/platform/tenants/{id} | Update a tenant
[**platformControllerUpsertSubscriptionPlan**](PlatformAdminApi.md#platformcontrollerupsertsubscriptionplan) | **POST** /api/v1/platform/subscription-plans | Create or update a subscription plan
[**platformControllerUpsertTenantSubscription**](PlatformAdminApi.md#platformcontrollerupserttenantsubscription) | **POST** /api/v1/platform/tenants/{tenantId}/subscription | Create or update tenant subscription


# **platformControllerCreatePolicy**
> platformControllerCreatePolicy()

Create a policy

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerCreatePolicy();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerCreatePolicy: $e\n');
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

# **platformControllerDeletePolicy**
> platformControllerDeletePolicy(id)

Delete a policy

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String id = id_example; // String | 

try {
    api.platformControllerDeletePolicy(id);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerDeletePolicy: $e\n');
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

# **platformControllerGetAllPlans**
> platformControllerGetAllPlans()

Get all subscription plans

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetAllPlans();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetAllPlans: $e\n');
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

# **platformControllerGetApiKeys**
> platformControllerGetApiKeys()

Get API keys

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetApiKeys();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetApiKeys: $e\n');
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

# **platformControllerGetAuditLogs**
> platformControllerGetAuditLogs()

Get platform audit logs

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetAuditLogs();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetAuditLogs: $e\n');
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

# **platformControllerGetDeployments**
> platformControllerGetDeployments()

Get deployment status and history

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetDeployments();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetDeployments: $e\n');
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

# **platformControllerGetLiveActivityFeed**
> platformControllerGetLiveActivityFeed()

Get live activity feed

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetLiveActivityFeed();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetLiveActivityFeed: $e\n');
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

# **platformControllerGetMaintenanceConfig**
> platformControllerGetMaintenanceConfig()

Get maintenance configuration

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetMaintenanceConfig();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetMaintenanceConfig: $e\n');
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

# **platformControllerGetPaymentIssues**
> platformControllerGetPaymentIssues()

Get payment issues

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetPaymentIssues();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetPaymentIssues: $e\n');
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

# **platformControllerGetPlatformMetrics**
> platformControllerGetPlatformMetrics()

Get platform metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetPlatformMetrics();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetPlatformMetrics: $e\n');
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

# **platformControllerGetPlatformRevenue**
> platformControllerGetPlatformRevenue(startDate, endDate)

Get platform revenue data

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String startDate = startDate_example; // String | 
final String endDate = endDate_example; // String | 

try {
    api.platformControllerGetPlatformRevenue(startDate, endDate);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetPlatformRevenue: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **startDate** | **String**|  | 
 **endDate** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **platformControllerGetPlatformStats**
> platformControllerGetPlatformStats()

Get platform-wide statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetPlatformStats();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetPlatformStats: $e\n');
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

# **platformControllerGetPolicies**
> platformControllerGetPolicies()

Get policy templates

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetPolicies();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetPolicies: $e\n');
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

# **platformControllerGetQuotaBreaches**
> platformControllerGetQuotaBreaches()

Get quota breaches

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetQuotaBreaches();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetQuotaBreaches: $e\n');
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

# **platformControllerGetRateLimitConfigs**
> platformControllerGetRateLimitConfigs()

Get rate limit configurations

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetRateLimitConfigs();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetRateLimitConfigs: $e\n');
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

# **platformControllerGetScheduledJobs**
> platformControllerGetScheduledJobs()

List scheduled jobs

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetScheduledJobs();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetScheduledJobs: $e\n');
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

# **platformControllerGetSecurityAuditLogs**
> platformControllerGetSecurityAuditLogs()

Get security audit logs

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetSecurityAuditLogs();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetSecurityAuditLogs: $e\n');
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

# **platformControllerGetSupportTickets**
> platformControllerGetSupportTickets(status)

List support tickets

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String status = status_example; // String | 

try {
    api.platformControllerGetSupportTickets(status);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetSupportTickets: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **platformControllerGetSystemHealth**
> platformControllerGetSystemHealth()

Get system health status

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetSystemHealth();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetSystemHealth: $e\n');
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

# **platformControllerGetTenantAnalytics**
> platformControllerGetTenantAnalytics(id)

Get analytics for a specific tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String id = id_example; // String | 

try {
    api.platformControllerGetTenantAnalytics(id);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetTenantAnalytics: $e\n');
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

# **platformControllerGetTenantById**
> platformControllerGetTenantById(id)

Get tenant by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String id = id_example; // String | 

try {
    api.platformControllerGetTenantById(id);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetTenantById: $e\n');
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

# **platformControllerGetTenantSubscription**
> platformControllerGetTenantSubscription(tenantId)

Get subscription for a tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String tenantId = tenantId_example; // String | 

try {
    api.platformControllerGetTenantSubscription(tenantId);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetTenantSubscription: $e\n');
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

# **platformControllerGetTenants**
> platformControllerGetTenants()

List all tenants

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetTenants();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetTenants: $e\n');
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

# **platformControllerGetTransferRequests**
> platformControllerGetTransferRequests()

List principal transfer requests

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerGetTransferRequests();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerGetTransferRequests: $e\n');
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

# **platformControllerReviewTransferRequest**
> platformControllerReviewTransferRequest(id)

Review a transfer request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String id = id_example; // String | 

try {
    api.platformControllerReviewTransferRequest(id);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerReviewTransferRequest: $e\n');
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

# **platformControllerSaveApiKeys**
> platformControllerSaveApiKeys()

Save API keys

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerSaveApiKeys();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerSaveApiKeys: $e\n');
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

# **platformControllerSaveMaintenanceConfig**
> platformControllerSaveMaintenanceConfig()

Save maintenance configuration

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerSaveMaintenanceConfig();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerSaveMaintenanceConfig: $e\n');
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

# **platformControllerUpdatePolicy**
> platformControllerUpdatePolicy(id)

Update a policy

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String id = id_example; // String | 

try {
    api.platformControllerUpdatePolicy(id);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerUpdatePolicy: $e\n');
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

# **platformControllerUpdateScheduledJob**
> platformControllerUpdateScheduledJob(id)

Update a scheduled job

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String id = id_example; // String | 

try {
    api.platformControllerUpdateScheduledJob(id);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerUpdateScheduledJob: $e\n');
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

# **platformControllerUpdateSupportTicket**
> platformControllerUpdateSupportTicket(id)

Update a support ticket

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String id = id_example; // String | 

try {
    api.platformControllerUpdateSupportTicket(id);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerUpdateSupportTicket: $e\n');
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

# **platformControllerUpdateTenant**
> platformControllerUpdateTenant(id)

Update a tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String id = id_example; // String | 

try {
    api.platformControllerUpdateTenant(id);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerUpdateTenant: $e\n');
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

# **platformControllerUpsertSubscriptionPlan**
> platformControllerUpsertSubscriptionPlan()

Create or update a subscription plan

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();

try {
    api.platformControllerUpsertSubscriptionPlan();
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerUpsertSubscriptionPlan: $e\n');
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

# **platformControllerUpsertTenantSubscription**
> platformControllerUpsertTenantSubscription(tenantId)

Create or update tenant subscription

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getPlatformAdminApi();
final String tenantId = tenantId_example; // String | 

try {
    api.platformControllerUpsertTenantSubscription(tenantId);
} on DioException catch (e) {
    print('Exception when calling PlatformAdminApi->platformControllerUpsertTenantSubscription: $e\n');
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

