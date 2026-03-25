# brightpath_api.api.AdvancedAnalyticsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**advancedAnalyticsControllerGetAdvancedAnalytics**](AdvancedAnalyticsApi.md#advancedanalyticscontrollergetadvancedanalytics) | **GET** /api/v1/analytics/advanced/overview | Get advanced analytics overview
[**advancedAnalyticsControllerGetClassPerformanceComparison**](AdvancedAnalyticsApi.md#advancedanalyticscontrollergetclassperformancecomparison) | **GET** /api/v1/analytics/advanced/class-performance | Compare class performance across academic year
[**advancedAnalyticsControllerGetPerformanceTrends**](AdvancedAnalyticsApi.md#advancedanalyticscontrollergetperformancetrends) | **GET** /api/v1/analytics/advanced/performance-trends | Get student performance trends
[**advancedAnalyticsControllerGetStudentEngagement**](AdvancedAnalyticsApi.md#advancedanalyticscontrollergetstudentengagement) | **GET** /api/v1/analytics/advanced/student-engagement | Get student engagement metrics
[**advancedAnalyticsControllerGetStudentsAtRisk**](AdvancedAnalyticsApi.md#advancedanalyticscontrollergetstudentsatrisk) | **GET** /api/v1/analytics/advanced/students-at-risk | Identify students at risk


# **advancedAnalyticsControllerGetAdvancedAnalytics**
> advancedAnalyticsControllerGetAdvancedAnalytics()

Get advanced analytics overview

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAdvancedAnalyticsApi();

try {
    api.advancedAnalyticsControllerGetAdvancedAnalytics();
} on DioException catch (e) {
    print('Exception when calling AdvancedAnalyticsApi->advancedAnalyticsControllerGetAdvancedAnalytics: $e\n');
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

# **advancedAnalyticsControllerGetClassPerformanceComparison**
> advancedAnalyticsControllerGetClassPerformanceComparison(academicYearId)

Compare class performance across academic year

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAdvancedAnalyticsApi();
final String academicYearId = academicYearId_example; // String | 

try {
    api.advancedAnalyticsControllerGetClassPerformanceComparison(academicYearId);
} on DioException catch (e) {
    print('Exception when calling AdvancedAnalyticsApi->advancedAnalyticsControllerGetClassPerformanceComparison: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **academicYearId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **advancedAnalyticsControllerGetPerformanceTrends**
> advancedAnalyticsControllerGetPerformanceTrends(studentId, termId)

Get student performance trends

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAdvancedAnalyticsApi();
final String studentId = studentId_example; // String | 
final String termId = termId_example; // String | 

try {
    api.advancedAnalyticsControllerGetPerformanceTrends(studentId, termId);
} on DioException catch (e) {
    print('Exception when calling AdvancedAnalyticsApi->advancedAnalyticsControllerGetPerformanceTrends: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **termId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **advancedAnalyticsControllerGetStudentEngagement**
> advancedAnalyticsControllerGetStudentEngagement()

Get student engagement metrics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAdvancedAnalyticsApi();

try {
    api.advancedAnalyticsControllerGetStudentEngagement();
} on DioException catch (e) {
    print('Exception when calling AdvancedAnalyticsApi->advancedAnalyticsControllerGetStudentEngagement: $e\n');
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

# **advancedAnalyticsControllerGetStudentsAtRisk**
> advancedAnalyticsControllerGetStudentsAtRisk()

Identify students at risk

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAdvancedAnalyticsApi();

try {
    api.advancedAnalyticsControllerGetStudentsAtRisk();
} on DioException catch (e) {
    print('Exception when calling AdvancedAnalyticsApi->advancedAnalyticsControllerGetStudentsAtRisk: $e\n');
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

