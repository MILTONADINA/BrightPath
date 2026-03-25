# brightpath_api.api.FinanceApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**financeControllerAutoMatchPayments**](FinanceApi.md#financecontrollerautomatchpayments) | **POST** /api/v1/finance/reconciliation/auto-match | Auto-match unreconciled payments
[**financeControllerCreatePaymentPlan**](FinanceApi.md#financecontrollercreatepaymentplan) | **POST** /api/v1/finance/payment-plans | Create a payment plan
[**financeControllerExportReport**](FinanceApi.md#financecontrollerexportreport) | **GET** /api/v1/finance/reports/export | Export financial report as Excel
[**financeControllerFindOneFeeStructure**](FinanceApi.md#financecontrollerfindonefeestructure) | **GET** /api/v1/finance/fee-structures/{id} | Get a fee structure by ID
[**financeControllerFindOnePayment**](FinanceApi.md#financecontrollerfindonepayment) | **GET** /api/v1/finance/payments/{id} | Get a payment by ID
[**financeControllerGetRecentInvoices**](FinanceApi.md#financecontrollergetrecentinvoices) | **GET** /api/v1/finance/invoices/recent | Get recent invoices
[**financeControllerGetRecentPayments**](FinanceApi.md#financecontrollergetrecentpayments) | **GET** /api/v1/finance/payments/recent | Get recent payments
[**financeControllerGetReconciliationHistory**](FinanceApi.md#financecontrollergetreconciliationhistory) | **GET** /api/v1/finance/reconciliation/history | Get reconciliation history
[**financeControllerGetStudentFinancialSummary**](FinanceApi.md#financecontrollergetstudentfinancialsummary) | **GET** /api/v1/finance/students/{studentId}/summary | Get financial summary for a student
[**financeControllerGetSummary**](FinanceApi.md#financecontrollergetsummary) | **GET** /api/v1/finance/summary | Get financial summary
[**financeControllerGetUnmatchedPayments**](FinanceApi.md#financecontrollergetunmatchedpayments) | **GET** /api/v1/finance/payments/unmatched | Get unmatched payments
[**financeControllerGetUnpaidInvoices**](FinanceApi.md#financecontrollergetunpaidinvoices) | **GET** /api/v1/finance/invoices/unpaid | Get unpaid invoices
[**financeControllerReconcilePayment**](FinanceApi.md#financecontrollerreconcilepayment) | **POST** /api/v1/finance/payments/{id}/reconcile | Reconcile a payment with a receipt
[**financeControllerReconcilePaymentManual**](FinanceApi.md#financecontrollerreconcilepaymentmanual) | **POST** /api/v1/finance/reconciliation | Manually reconcile a payment to an invoice
[**financeControllerVerifyReceiptUniqueness**](FinanceApi.md#financecontrollerverifyreceiptuniqueness) | **POST** /api/v1/finance/payments/verify-receipt | Verify receipt number uniqueness


# **financeControllerAutoMatchPayments**
> financeControllerAutoMatchPayments()

Auto-match unreconciled payments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();

try {
    api.financeControllerAutoMatchPayments();
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerAutoMatchPayments: $e\n');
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

# **financeControllerCreatePaymentPlan**
> financeControllerCreatePaymentPlan()

Create a payment plan

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();

try {
    api.financeControllerCreatePaymentPlan();
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerCreatePaymentPlan: $e\n');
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

# **financeControllerExportReport**
> financeControllerExportReport(startDate, endDate)

Export financial report as Excel

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();
final String startDate = startDate_example; // String | 
final String endDate = endDate_example; // String | 

try {
    api.financeControllerExportReport(startDate, endDate);
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerExportReport: $e\n');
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

# **financeControllerFindOneFeeStructure**
> financeControllerFindOneFeeStructure(id)

Get a fee structure by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();
final String id = id_example; // String | 

try {
    api.financeControllerFindOneFeeStructure(id);
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerFindOneFeeStructure: $e\n');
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

# **financeControllerFindOnePayment**
> financeControllerFindOnePayment(id)

Get a payment by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();
final String id = id_example; // String | 

try {
    api.financeControllerFindOnePayment(id);
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerFindOnePayment: $e\n');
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

# **financeControllerGetRecentInvoices**
> financeControllerGetRecentInvoices(limit)

Get recent invoices

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();
final num limit = 8.14; // num | 

try {
    api.financeControllerGetRecentInvoices(limit);
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerGetRecentInvoices: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financeControllerGetRecentPayments**
> financeControllerGetRecentPayments(limit)

Get recent payments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();
final num limit = 8.14; // num | 

try {
    api.financeControllerGetRecentPayments(limit);
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerGetRecentPayments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financeControllerGetReconciliationHistory**
> financeControllerGetReconciliationHistory(limit)

Get reconciliation history

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();
final num limit = 8.14; // num | 

try {
    api.financeControllerGetReconciliationHistory(limit);
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerGetReconciliationHistory: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financeControllerGetStudentFinancialSummary**
> financeControllerGetStudentFinancialSummary(studentId)

Get financial summary for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();
final String studentId = studentId_example; // String | 

try {
    api.financeControllerGetStudentFinancialSummary(studentId);
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerGetStudentFinancialSummary: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financeControllerGetSummary**
> financeControllerGetSummary()

Get financial summary

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();

try {
    api.financeControllerGetSummary();
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerGetSummary: $e\n');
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

# **financeControllerGetUnmatchedPayments**
> financeControllerGetUnmatchedPayments()

Get unmatched payments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();

try {
    api.financeControllerGetUnmatchedPayments();
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerGetUnmatchedPayments: $e\n');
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

# **financeControllerGetUnpaidInvoices**
> financeControllerGetUnpaidInvoices()

Get unpaid invoices

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();

try {
    api.financeControllerGetUnpaidInvoices();
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerGetUnpaidInvoices: $e\n');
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

# **financeControllerReconcilePayment**
> financeControllerReconcilePayment(id)

Reconcile a payment with a receipt

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();
final String id = id_example; // String | 

try {
    api.financeControllerReconcilePayment(id);
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerReconcilePayment: $e\n');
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

# **financeControllerReconcilePaymentManual**
> financeControllerReconcilePaymentManual()

Manually reconcile a payment to an invoice

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();

try {
    api.financeControllerReconcilePaymentManual();
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerReconcilePaymentManual: $e\n');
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

# **financeControllerVerifyReceiptUniqueness**
> financeControllerVerifyReceiptUniqueness()

Verify receipt number uniqueness

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinanceApi();

try {
    api.financeControllerVerifyReceiptUniqueness();
} on DioException catch (e) {
    print('Exception when calling FinanceApi->financeControllerVerifyReceiptUniqueness: $e\n');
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

