# brightpath_api.model.LinkGuardianToStudentDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**tenantId** | **String** | Tenant UUID | 
**studentId** | **String** | Student UUID to link | 
**guardianId** | **String** | Guardian UUID to link | 
**relationship** | **String** | Relationship to the student | 
**isPrimaryContact** | **bool** | Whether this guardian is the primary contact | [optional] [default to false]
**isEmergencyContact** | **bool** | Whether this guardian is an emergency contact | [optional] [default to true]
**canPickup** | **bool** | Whether this guardian can pick up the student | [optional] [default to true]
**custodyRights** | **String** | Custody rights level | [optional] 
**notes** | **String** | Additional notes | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


