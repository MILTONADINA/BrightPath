# brightpath_api.api.OwnerApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**ownerControllerAssignPrincipal**](OwnerApi.md#ownercontrollerassignprincipal) | **POST** /api/v1/owner/schools/{id}/assign-principal | Assign a principal to a school
[**ownerControllerCreateInstitution**](OwnerApi.md#ownercontrollercreateinstitution) | **POST** /api/v1/owner/institutions | Create an institution
[**ownerControllerCreateSchool**](OwnerApi.md#ownercontrollercreateschool) | **POST** /api/v1/owner/organizations/{id}/schools | Create a school under an organization
[**ownerControllerDeleteSchool**](OwnerApi.md#ownercontrollerdeleteschool) | **DELETE** /api/v1/owner/schools/{id} | Delete a school
[**ownerControllerFindOrganization**](OwnerApi.md#ownercontrollerfindorganization) | **GET** /api/v1/owner/organizations/{id} | Get organization by ID
[**ownerControllerFindOrganizationSchools**](OwnerApi.md#ownercontrollerfindorganizationschools) | **GET** /api/v1/owner/organizations/{id}/schools | List schools under an organization
[**ownerControllerFindOrganizations**](OwnerApi.md#ownercontrollerfindorganizations) | **GET** /api/v1/owner/organizations | List organizations
[**ownerControllerFindSchool**](OwnerApi.md#ownercontrollerfindschool) | **GET** /api/v1/owner/schools/{id} | Get school by ID
[**ownerControllerFindSchoolsDirectory**](OwnerApi.md#ownercontrollerfindschoolsdirectory) | **GET** /api/v1/owner/schools | Search schools directory
[**ownerControllerGetAggregatedMetrics**](OwnerApi.md#ownercontrollergetaggregatedmetrics) | **GET** /api/v1/owner/network/metrics | Get aggregated network metrics
[**ownerControllerGetAggregatedReport**](OwnerApi.md#ownercontrollergetaggregatedreport) | **GET** /api/v1/owner/analytics/aggregated-report | Get aggregated analytics report
[**ownerControllerGetAvailablePrincipals**](OwnerApi.md#ownercontrollergetavailableprincipals) | **GET** /api/v1/owner/organizations/{id}/available-principals | Get available principals for an organization
[**ownerControllerGetDashboardMetrics**](OwnerApi.md#ownercontrollergetdashboardmetrics) | **GET** /api/v1/owner/dashboard/metrics | Get dashboard metrics
[**ownerControllerGetDashboardSchools**](OwnerApi.md#ownercontrollergetdashboardschools) | **GET** /api/v1/owner/dashboard/schools | Get schools for the owner dashboard
[**ownerControllerGetInstitutions**](OwnerApi.md#ownercontrollergetinstitutions) | **GET** /api/v1/owner/institutions | List institutions
[**ownerControllerGetNetworkStats**](OwnerApi.md#ownercontrollergetnetworkstats) | **GET** /api/v1/owner/network/stats | Get network statistics
[**ownerControllerGetNetworkSubscription**](OwnerApi.md#ownercontrollergetnetworksubscription) | **GET** /api/v1/owner/network/subscription | Get network subscription details
[**ownerControllerGetOwnerContext**](OwnerApi.md#ownercontrollergetownercontext) | **GET** /api/v1/owner/context | Get owner context for the current user
[**ownerControllerGetSchoolComparison**](OwnerApi.md#ownercontrollergetschoolcomparison) | **GET** /api/v1/owner/analytics/school-comparison | Get school comparison analytics
[**ownerControllerGetSchoolsWithPrincipals**](OwnerApi.md#ownercontrollergetschoolswithprincipals) | **GET** /api/v1/owner/schools/with-principals | Get schools with assigned principals
[**ownerControllerGetSharedResources**](OwnerApi.md#ownercontrollergetsharedresources) | **GET** /api/v1/owner/shared-resources | Get shared resources across the network
[**ownerControllerInvitePrincipal**](OwnerApi.md#ownercontrollerinviteprincipal) | **POST** /api/v1/owner/schools/{id}/invite-principal | Invite a principal to a school
[**ownerControllerUpdateSchool**](OwnerApi.md#ownercontrollerupdateschool) | **PATCH** /api/v1/owner/schools/{id} | Update a school


# **ownerControllerAssignPrincipal**
> ownerControllerAssignPrincipal(id)

Assign a principal to a school

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerAssignPrincipal(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerAssignPrincipal: $e\n');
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

# **ownerControllerCreateInstitution**
> ownerControllerCreateInstitution()

Create an institution

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerCreateInstitution();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerCreateInstitution: $e\n');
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

# **ownerControllerCreateSchool**
> ownerControllerCreateSchool(id)

Create a school under an organization

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerCreateSchool(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerCreateSchool: $e\n');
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

# **ownerControllerDeleteSchool**
> ownerControllerDeleteSchool(id)

Delete a school

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerDeleteSchool(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerDeleteSchool: $e\n');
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

# **ownerControllerFindOrganization**
> ownerControllerFindOrganization(id)

Get organization by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerFindOrganization(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerFindOrganization: $e\n');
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

# **ownerControllerFindOrganizationSchools**
> ownerControllerFindOrganizationSchools(id)

List schools under an organization

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerFindOrganizationSchools(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerFindOrganizationSchools: $e\n');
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

# **ownerControllerFindOrganizations**
> ownerControllerFindOrganizations()

List organizations

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerFindOrganizations();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerFindOrganizations: $e\n');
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

# **ownerControllerFindSchool**
> ownerControllerFindSchool(id)

Get school by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerFindSchool(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerFindSchool: $e\n');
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

# **ownerControllerFindSchoolsDirectory**
> ownerControllerFindSchoolsDirectory(search)

Search schools directory

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String search = search_example; // String | 

try {
    api.ownerControllerFindSchoolsDirectory(search);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerFindSchoolsDirectory: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **search** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **ownerControllerGetAggregatedMetrics**
> ownerControllerGetAggregatedMetrics(start, end)

Get aggregated network metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String start = start_example; // String | 
final String end = end_example; // String | 

try {
    api.ownerControllerGetAggregatedMetrics(start, end);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetAggregatedMetrics: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **start** | **String**|  | 
 **end** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **ownerControllerGetAggregatedReport**
> ownerControllerGetAggregatedReport(start, end)

Get aggregated analytics report

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String start = start_example; // String | 
final String end = end_example; // String | 

try {
    api.ownerControllerGetAggregatedReport(start, end);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetAggregatedReport: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **start** | **String**|  | 
 **end** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **ownerControllerGetAvailablePrincipals**
> ownerControllerGetAvailablePrincipals(id)

Get available principals for an organization

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerGetAvailablePrincipals(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetAvailablePrincipals: $e\n');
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

# **ownerControllerGetDashboardMetrics**
> ownerControllerGetDashboardMetrics()

Get dashboard metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerGetDashboardMetrics();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetDashboardMetrics: $e\n');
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

# **ownerControllerGetDashboardSchools**
> ownerControllerGetDashboardSchools(search)

Get schools for the owner dashboard

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String search = search_example; // String | 

try {
    api.ownerControllerGetDashboardSchools(search);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetDashboardSchools: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **search** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **ownerControllerGetInstitutions**
> ownerControllerGetInstitutions()

List institutions

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerGetInstitutions();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetInstitutions: $e\n');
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

# **ownerControllerGetNetworkStats**
> ownerControllerGetNetworkStats()

Get network statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerGetNetworkStats();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetNetworkStats: $e\n');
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

# **ownerControllerGetNetworkSubscription**
> ownerControllerGetNetworkSubscription()

Get network subscription details

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerGetNetworkSubscription();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetNetworkSubscription: $e\n');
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

# **ownerControllerGetOwnerContext**
> ownerControllerGetOwnerContext()

Get owner context for the current user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerGetOwnerContext();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetOwnerContext: $e\n');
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

# **ownerControllerGetSchoolComparison**
> ownerControllerGetSchoolComparison(start, end)

Get school comparison analytics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String start = start_example; // String | 
final String end = end_example; // String | 

try {
    api.ownerControllerGetSchoolComparison(start, end);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetSchoolComparison: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **start** | **String**|  | 
 **end** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **ownerControllerGetSchoolsWithPrincipals**
> ownerControllerGetSchoolsWithPrincipals()

Get schools with assigned principals

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerGetSchoolsWithPrincipals();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetSchoolsWithPrincipals: $e\n');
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

# **ownerControllerGetSharedResources**
> ownerControllerGetSharedResources()

Get shared resources across the network

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();

try {
    api.ownerControllerGetSharedResources();
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerGetSharedResources: $e\n');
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

# **ownerControllerInvitePrincipal**
> ownerControllerInvitePrincipal(id)

Invite a principal to a school

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerInvitePrincipal(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerInvitePrincipal: $e\n');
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

# **ownerControllerUpdateSchool**
> ownerControllerUpdateSchool(id)

Update a school

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getOwnerApi();
final String id = id_example; // String | 

try {
    api.ownerControllerUpdateSchool(id);
} on DioException catch (e) {
    print('Exception when calling OwnerApi->ownerControllerUpdateSchool: $e\n');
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

