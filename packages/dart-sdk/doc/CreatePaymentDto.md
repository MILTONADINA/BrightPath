# brightpath_api.model.CreatePaymentDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**receiptNumber** | **String** | Unique receipt number | 
**studentId** | **String** | Student UUID | 
**invoiceId** | **String** | Associated invoice UUID | [optional] 
**amount** | **num** | Payment amount | 
**paymentMethod** | **String** | Payment method | 
**paymentReference** | **String** | External payment reference | [optional] 
**phoneNumber** | **String** | Phone number for mobile payments | [optional] 
**paymentDate** | **String** | Date the payment was made | 
**status** | **String** | Payment status | [optional] 
**notes** | **String** | Additional notes | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


