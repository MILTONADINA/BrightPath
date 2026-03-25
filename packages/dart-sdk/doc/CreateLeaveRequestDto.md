# brightpath_api.model.CreateLeaveRequestDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**tenantId** | **String** | Tenant UUID | 
**staffId** | **String** | Staff member UUID | 
**leaveType** | **String** | Type of leave | 
**startDate** | **String** | Start date of leave (ISO 8601) | 
**endDate** | **String** | End date of leave (ISO 8601) | 
**totalDays** | **num** | Total number of leave days | 
**reason** | **String** | Reason for leave request | 
**attachmentUrl** | **String** | URL of supporting document | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


