# brightpath_api.api.ReportCardsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**reportCardsControllerGenerateBulkReportCards**](ReportCardsApi.md#reportcardscontrollergeneratebulkreportcards) | **GET** /api/v1/report-cards/class/{classId}/bulk | Generate bulk report cards for a class
[**reportCardsControllerGenerateReportCard**](ReportCardsApi.md#reportcardscontrollergeneratereportcard) | **GET** /api/v1/report-cards/student/{studentId} | Generate report card for a student


# **reportCardsControllerGenerateBulkReportCards**
> reportCardsControllerGenerateBulkReportCards(classId, termId, tenantId)

Generate bulk report cards for a class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getReportCardsApi();
final String classId = classId_example; // String | 
final String termId = termId_example; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.reportCardsControllerGenerateBulkReportCards(classId, termId, tenantId);
} on DioException catch (e) {
    print('Exception when calling ReportCardsApi->reportCardsControllerGenerateBulkReportCards: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 
 **termId** | **String**|  | 
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **reportCardsControllerGenerateReportCard**
> reportCardsControllerGenerateReportCard(studentId, termId, tenantId)

Generate report card for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getReportCardsApi();
final String studentId = studentId_example; // String | 
final String termId = termId_example; // String | 
final String tenantId = tenantId_example; // String | 

try {
    api.reportCardsControllerGenerateReportCard(studentId, termId, tenantId);
} on DioException catch (e) {
    print('Exception when calling ReportCardsApi->reportCardsControllerGenerateReportCard: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **termId** | **String**|  | 
 **tenantId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

