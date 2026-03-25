# brightpath_api.model.CreateCourseDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**courseCode** | **String** | Course code | 
**courseName** | **String** | Course name | 
**description** | **String** | Course description | [optional] 
**creditHours** | **num** | Credit hours | 
**theoryHours** | **num** | Theory hours | [optional] [default to 0]
**practicalHours** | **num** | Practical hours | [optional] [default to 0]
**level** | **num** | Course level | 
**isElective** | **bool** | Whether the course is an elective | [optional] [default to false]
**isActive** | **bool** | Whether the course is active | [optional] [default to true]
**programId** | **String** | Program ID to link course to | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


