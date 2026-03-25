# brightpath_api.model.CreateCalendarEventDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**title** | **String** | Event title | 
**description** | **String** | Event description | [optional] 
**startDate** | **String** | Start date/time | 
**endDate** | **String** | End date/time | 
**type** | **String** | Event type | [optional] 
**allDay** | **bool** | Is this an all-day event | [optional] [default to false]
**location** | **String** | Event location | [optional] 
**metadata** | [**JsonObject**](.md) | Additional metadata | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


