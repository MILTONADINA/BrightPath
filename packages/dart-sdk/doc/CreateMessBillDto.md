# brightpath_api.model.CreateMessBillDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**hostelAllocationId** | **String** | Hostel allocation ID | 
**billingPeriodStart** | **String** | Billing period start date | 
**billingPeriodEnd** | **String** | Billing period end date | 
**mealPlanType** | **String** | Meal plan type | [optional] 
**totalAmount** | **num** | Total bill amount | 
**amountPaid** | **num** | Amount already paid | [optional] [default to 0]
**paymentStatus** | **String** | Payment status | [optional] 
**mealsConsumed** | **num** | Number of meals consumed | [optional] [default to 0]
**dueDate** | **String** | Payment due date | [optional] 
**notes** | **String** | Additional notes | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


