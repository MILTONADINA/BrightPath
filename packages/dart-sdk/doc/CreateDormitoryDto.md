# brightpath_api.model.CreateDormitoryDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**organizationId** | **String** | Organization ID | 
**name** | **String** | Dormitory name | 
**code** | **String** | Dormitory code | [optional] 
**description** | **String** | Dormitory description | [optional] 
**genderRestriction** | **String** | Gender restriction | [optional] 
**capacity** | **num** | Total capacity | 
**currentOccupancy** | **num** | Current occupancy count | [optional] [default to 0]
**wardenId** | **String** | Warden staff ID | [optional] 
**assistantWardenId** | **String** | Assistant warden staff ID | [optional] 
**buildingNumber** | **String** | Building number | [optional] 
**floorCount** | **num** | Number of floors | [optional] 
**isActive** | **bool** | Whether the dormitory is active | [optional] [default to true]

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


