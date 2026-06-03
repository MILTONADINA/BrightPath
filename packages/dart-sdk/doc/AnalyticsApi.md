# brightpath_api.api.AnalyticsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**analyticsControllerCalculateRealTimeUsage**](AnalyticsApi.md#analyticscontrollercalculaterealtimeusage) | **GET** /api/v1/analytics/usage/realtime | Calculate real-time usage metrics
[**analyticsControllerCreateOnboardingState**](AnalyticsApi.md#analyticscontrollercreateonboardingstate) | **POST** /api/v1/analytics/onboarding/state | Create onboarding state
[**analyticsControllerFetchEngagementMetrics**](AnalyticsApi.md#analyticscontrollerfetchengagementmetrics) | **GET** /api/v1/analytics/engagement/metrics | Fetch engagement metrics
[**analyticsControllerFetchPerformanceMetrics**](AnalyticsApi.md#analyticscontrollerfetchperformancemetrics) | **GET** /api/v1/analytics/performance/metrics | Fetch performance metrics
[**analyticsControllerFetchSystemHealthMetrics**](AnalyticsApi.md#analyticscontrollerfetchsystemhealthmetrics) | **GET** /api/v1/analytics/system/health | Fetch system health metrics
[**analyticsControllerFetchValidationRules**](AnalyticsApi.md#analyticscontrollerfetchvalidationrules) | **GET** /api/v1/analytics/validation-rules | Fetch validation rules
[**analyticsControllerGetAcademicPerformance**](AnalyticsApi.md#analyticscontrollergetacademicperformance) | **GET** /api/v1/analytics/academic/performance | Get academic performance data
[**analyticsControllerGetAttendanceByClass**](AnalyticsApi.md#analyticscontrollergetattendancebyclass) | **GET** /api/v1/analytics/attendance/by-class | Get attendance by class
[**analyticsControllerGetAttendanceTrends**](AnalyticsApi.md#analyticscontrollergetattendancetrends) | **GET** /api/v1/analytics/attendance/trends | Get attendance trends
[**analyticsControllerGetClassComparisons**](AnalyticsApi.md#analyticscontrollergetclasscomparisons) | **GET** /api/v1/analytics/class-comparisons | Get class-level performance comparisons
[**analyticsControllerGetDashboardStats**](AnalyticsApi.md#analyticscontrollergetdashboardstats) | **GET** /api/v1/analytics/dashboard/stats | Get dashboard statistics
[**analyticsControllerGetFinancialTrends**](AnalyticsApi.md#analyticscontrollergetfinancialtrends) | **GET** /api/v1/analytics/finance/trends | Get financial trends
[**analyticsControllerGetIncompleteOnboarding**](AnalyticsApi.md#analyticscontrollergetincompleteonboarding) | **GET** /api/v1/analytics/onboarding/incomplete | Get incomplete onboarding status
[**analyticsControllerGetNetworkAnalytics**](AnalyticsApi.md#analyticscontrollergetnetworkanalytics) | **GET** /api/v1/analytics/network/analytics | Get network analytics
[**analyticsControllerGetOnboardingFunnelData**](AnalyticsApi.md#analyticscontrollergetonboardingfunneldata) | **GET** /api/v1/analytics/onboarding/funnel | Get onboarding funnel data
[**analyticsControllerGetOnboardingStats**](AnalyticsApi.md#analyticscontrollergetonboardingstats) | **GET** /api/v1/analytics/onboarding/stats | Get onboarding statistics
[**analyticsControllerGetRecentSignups**](AnalyticsApi.md#analyticscontrollergetrecentsignups) | **GET** /api/v1/analytics/signups/recent | Get recent signups
[**analyticsControllerGetRevenueByPaymentMethod**](AnalyticsApi.md#analyticscontrollergetrevenuebypaymentmethod) | **GET** /api/v1/analytics/finance/revenue-by-method | Get revenue by payment method
[**analyticsControllerGetSchoolStats**](AnalyticsApi.md#analyticscontrollergetschoolstats) | **GET** /api/v1/analytics/school/stats | Get school statistics
[**analyticsControllerGetStudentEnrollmentStats**](AnalyticsApi.md#analyticscontrollergetstudentenrollmentstats) | **GET** /api/v1/analytics/student/enrollment-stats | Get student enrollment statistics
[**analyticsControllerGetTopPerformers**](AnalyticsApi.md#analyticscontrollergettopperformers) | **GET** /api/v1/analytics/academic/top-performers | Get top-performing students
[**analyticsControllerTrackOnboardingEvent**](AnalyticsApi.md#analyticscontrollertrackonboardingevent) | **POST** /api/v1/analytics/onboarding/events | Track onboarding event


# **analyticsControllerCalculateRealTimeUsage**
> analyticsControllerCalculateRealTimeUsage()

Calculate real-time usage metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerCalculateRealTimeUsage();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerCalculateRealTimeUsage: $e\n');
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

# **analyticsControllerCreateOnboardingState**
> analyticsControllerCreateOnboardingState()

Create onboarding state

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerCreateOnboardingState();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerCreateOnboardingState: $e\n');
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

# **analyticsControllerFetchEngagementMetrics**
> analyticsControllerFetchEngagementMetrics()

Fetch engagement metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerFetchEngagementMetrics();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerFetchEngagementMetrics: $e\n');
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

# **analyticsControllerFetchPerformanceMetrics**
> analyticsControllerFetchPerformanceMetrics()

Fetch performance metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerFetchPerformanceMetrics();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerFetchPerformanceMetrics: $e\n');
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

# **analyticsControllerFetchSystemHealthMetrics**
> analyticsControllerFetchSystemHealthMetrics()

Fetch system health metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerFetchSystemHealthMetrics();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerFetchSystemHealthMetrics: $e\n');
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

# **analyticsControllerFetchValidationRules**
> analyticsControllerFetchValidationRules()

Fetch validation rules

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerFetchValidationRules();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerFetchValidationRules: $e\n');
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

# **analyticsControllerGetAcademicPerformance**
> analyticsControllerGetAcademicPerformance(termId)

Get academic performance data

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();
final String termId = termId_example; // String | 

try {
    api.analyticsControllerGetAcademicPerformance(termId);
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetAcademicPerformance: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **termId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **analyticsControllerGetAttendanceByClass**
> analyticsControllerGetAttendanceByClass()

Get attendance by class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetAttendanceByClass();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetAttendanceByClass: $e\n');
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

# **analyticsControllerGetAttendanceTrends**
> analyticsControllerGetAttendanceTrends(days)

Get attendance trends

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();
final num days = 8.14; // num | 

try {
    api.analyticsControllerGetAttendanceTrends(days);
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetAttendanceTrends: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **days** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **analyticsControllerGetClassComparisons**
> analyticsControllerGetClassComparisons()

Get class-level performance comparisons

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetClassComparisons();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetClassComparisons: $e\n');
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

# **analyticsControllerGetDashboardStats**
> analyticsControllerGetDashboardStats()

Get dashboard statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetDashboardStats();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetDashboardStats: $e\n');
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

# **analyticsControllerGetFinancialTrends**
> analyticsControllerGetFinancialTrends(months)

Get financial trends

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();
final num months = 8.14; // num | 

try {
    api.analyticsControllerGetFinancialTrends(months);
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetFinancialTrends: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **months** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **analyticsControllerGetIncompleteOnboarding**
> analyticsControllerGetIncompleteOnboarding()

Get incomplete onboarding status

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetIncompleteOnboarding();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetIncompleteOnboarding: $e\n');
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

# **analyticsControllerGetNetworkAnalytics**
> analyticsControllerGetNetworkAnalytics()

Get network analytics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetNetworkAnalytics();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetNetworkAnalytics: $e\n');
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

# **analyticsControllerGetOnboardingFunnelData**
> analyticsControllerGetOnboardingFunnelData()

Get onboarding funnel data

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetOnboardingFunnelData();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetOnboardingFunnelData: $e\n');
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

# **analyticsControllerGetOnboardingStats**
> analyticsControllerGetOnboardingStats()

Get onboarding statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetOnboardingStats();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetOnboardingStats: $e\n');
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

# **analyticsControllerGetRecentSignups**
> analyticsControllerGetRecentSignups(days)

Get recent signups

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();
final num days = 8.14; // num | 

try {
    api.analyticsControllerGetRecentSignups(days);
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetRecentSignups: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **days** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **analyticsControllerGetRevenueByPaymentMethod**
> analyticsControllerGetRevenueByPaymentMethod()

Get revenue by payment method

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetRevenueByPaymentMethod();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetRevenueByPaymentMethod: $e\n');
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

# **analyticsControllerGetSchoolStats**
> analyticsControllerGetSchoolStats()

Get school statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetSchoolStats();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetSchoolStats: $e\n');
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

# **analyticsControllerGetStudentEnrollmentStats**
> analyticsControllerGetStudentEnrollmentStats()

Get student enrollment statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetStudentEnrollmentStats();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetStudentEnrollmentStats: $e\n');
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

# **analyticsControllerGetTopPerformers**
> analyticsControllerGetTopPerformers()

Get top-performing students

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerGetTopPerformers();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerGetTopPerformers: $e\n');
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

# **analyticsControllerTrackOnboardingEvent**
> analyticsControllerTrackOnboardingEvent()

Track onboarding event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAnalyticsApi();

try {
    api.analyticsControllerTrackOnboardingEvent();
} on DioException catch (e) {
    print('Exception when calling AnalyticsApi->analyticsControllerTrackOnboardingEvent: $e\n');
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

