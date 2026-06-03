# brightpath_api.api.FinancialApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**financialControllerCheckMpesaStatus**](FinancialApi.md#financialcontrollercheckmpesastatus) | **GET** /api/v1/finance/mpesa/status/{checkoutRequestId} | Check M-Pesa payment status
[**financialControllerCreateFeeStructure**](FinancialApi.md#financialcontrollercreatefeestructure) | **POST** /api/v1/finance/fee-structures | Create a fee structure
[**financialControllerCreateInvoice**](FinancialApi.md#financialcontrollercreateinvoice) | **POST** /api/v1/finance/invoices | Create an invoice
[**financialControllerDeleteFeeStructure**](FinancialApi.md#financialcontrollerdeletefeestructure) | **DELETE** /api/v1/finance/fee-structures/{id} | Delete a fee structure
[**financialControllerFindAllFeeStructures**](FinancialApi.md#financialcontrollerfindallfeestructures) | **GET** /api/v1/finance/fee-structures | List all fee structures
[**financialControllerFindAllInvoices**](FinancialApi.md#financialcontrollerfindallinvoices) | **GET** /api/v1/finance/invoices | List all invoices
[**financialControllerFindAllPayments**](FinancialApi.md#financialcontrollerfindallpayments) | **GET** /api/v1/finance/payments | List all payments
[**financialControllerFindOneInvoice**](FinancialApi.md#financialcontrollerfindoneinvoice) | **GET** /api/v1/finance/invoices/{id} | Get invoice by ID
[**financialControllerGetFeeStats**](FinancialApi.md#financialcontrollergetfeestats) | **GET** /api/v1/finance/stats | Get fee statistics
[**financialControllerGetReceipt**](FinancialApi.md#financialcontrollergetreceipt) | **GET** /api/v1/finance/payments/{id}/receipt | Get payment receipt
[**financialControllerInitiateMpesaPayment**](FinancialApi.md#financialcontrollerinitiatempesapayment) | **POST** /api/v1/finance/mpesa/stk-push | Initiate M-Pesa STK push payment
[**financialControllerRecordPayment**](FinancialApi.md#financialcontrollerrecordpayment) | **POST** /api/v1/finance/payments | Record a payment
[**financialControllerUpdateFeeStructure**](FinancialApi.md#financialcontrollerupdatefeestructure) | **PATCH** /api/v1/finance/fee-structures/{id} | Update a fee structure
[**financialControllerUpdateInvoice**](FinancialApi.md#financialcontrollerupdateinvoice) | **PATCH** /api/v1/finance/invoices/{id} | Update an invoice


# **financialControllerCheckMpesaStatus**
> financialControllerCheckMpesaStatus(checkoutRequestId)

Check M-Pesa payment status

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final String checkoutRequestId = checkoutRequestId_example; // String | 

try {
    api.financialControllerCheckMpesaStatus(checkoutRequestId);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerCheckMpesaStatus: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **checkoutRequestId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financialControllerCreateFeeStructure**
> financialControllerCreateFeeStructure(body)

Create a fee structure

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final JsonObject body = Object; // JsonObject | 

try {
    api.financialControllerCreateFeeStructure(body);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerCreateFeeStructure: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **body** | **JsonObject**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financialControllerCreateInvoice**
> financialControllerCreateInvoice(body)

Create an invoice

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final JsonObject body = Object; // JsonObject | 

try {
    api.financialControllerCreateInvoice(body);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerCreateInvoice: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **body** | **JsonObject**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financialControllerDeleteFeeStructure**
> financialControllerDeleteFeeStructure(id)

Delete a fee structure

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final String id = id_example; // String | 

try {
    api.financialControllerDeleteFeeStructure(id);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerDeleteFeeStructure: $e\n');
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

# **financialControllerFindAllFeeStructures**
> financialControllerFindAllFeeStructures()

List all fee structures

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();

try {
    api.financialControllerFindAllFeeStructures();
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerFindAllFeeStructures: $e\n');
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

# **financialControllerFindAllInvoices**
> financialControllerFindAllInvoices(studentId, status)

List all invoices

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final String studentId = studentId_example; // String | 
final String status = status_example; // String | 

try {
    api.financialControllerFindAllInvoices(studentId, status);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerFindAllInvoices: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financialControllerFindAllPayments**
> financialControllerFindAllPayments(studentId)

List all payments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final String studentId = studentId_example; // String | 

try {
    api.financialControllerFindAllPayments(studentId);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerFindAllPayments: $e\n');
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

# **financialControllerFindOneInvoice**
> financialControllerFindOneInvoice(id)

Get invoice by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final String id = id_example; // String | 

try {
    api.financialControllerFindOneInvoice(id);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerFindOneInvoice: $e\n');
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

# **financialControllerGetFeeStats**
> financialControllerGetFeeStats()

Get fee statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();

try {
    api.financialControllerGetFeeStats();
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerGetFeeStats: $e\n');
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

# **financialControllerGetReceipt**
> financialControllerGetReceipt(id)

Get payment receipt

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final String id = id_example; // String | 

try {
    api.financialControllerGetReceipt(id);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerGetReceipt: $e\n');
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

# **financialControllerInitiateMpesaPayment**
> financialControllerInitiateMpesaPayment(body)

Initiate M-Pesa STK push payment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final JsonObject body = Object; // JsonObject | 

try {
    api.financialControllerInitiateMpesaPayment(body);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerInitiateMpesaPayment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **body** | **JsonObject**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financialControllerRecordPayment**
> financialControllerRecordPayment(body)

Record a payment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final JsonObject body = Object; // JsonObject | 

try {
    api.financialControllerRecordPayment(body);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerRecordPayment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **body** | **JsonObject**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financialControllerUpdateFeeStructure**
> financialControllerUpdateFeeStructure(id, body)

Update a fee structure

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final String id = id_example; // String | 
final JsonObject body = Object; // JsonObject | 

try {
    api.financialControllerUpdateFeeStructure(id, body);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerUpdateFeeStructure: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **body** | **JsonObject**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **financialControllerUpdateInvoice**
> financialControllerUpdateInvoice(id, body)

Update an invoice

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getFinancialApi();
final String id = id_example; // String | 
final JsonObject body = Object; // JsonObject | 

try {
    api.financialControllerUpdateInvoice(id, body);
} on DioException catch (e) {
    print('Exception when calling FinancialApi->financialControllerUpdateInvoice: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **body** | **JsonObject**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

