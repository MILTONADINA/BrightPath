# brightpath_api.model.CreateRoomDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**dormitoryId** | **String** | Dormitory ID | 
**roomNumber** | **String** | Room number | 
**roomType** | **String** | Room type | [optional] 
**floorNumber** | **num** | Floor number | [optional] 
**capacity** | **num** | Room capacity | 
**currentOccupancy** | **num** | Current occupancy | [optional] [default to 0]
**hasBathroom** | **bool** | Has attached bathroom | [optional] [default to false]
**isAccessible** | **bool** | Is wheelchair accessible | [optional] [default to false]
**condition** | **String** | Room condition | [optional] 
**isActive** | **bool** | Whether the room is active | [optional] [default to true]
**notes** | **String** | Additional notes | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


