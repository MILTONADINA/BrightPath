# brightpath_api.model.CreateInvoiceWithItemsDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**invoiceNumber** | **String** | Unique invoice number | 
**studentId** | **String** | Student UUID | 
**academicYearId** | **String** | Academic year UUID | 
**termId** | **String** | Term UUID | [optional] 
**issueDate** | **String** | Invoice issue date | 
**dueDate** | **String** | Invoice due date | 
**subtotal** | **num** | Subtotal before discounts | [optional] 
**discountAmount** | **num** | Discount amount | [optional] 
**totalAmount** | **num** | Total amount after discounts | [optional] 
**status** | **String** | Invoice status | [optional] 
**notes** | **String** | Additional notes | [optional] 
**items** | [**BuiltList&lt;InvoiceItemDto&gt;**](InvoiceItemDto.md) | Invoice line items | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


