# brightpath_api.model.UpdateAssignmentDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**title** | **String** | Assignment title | [optional] 
**description** | **String** | Assignment description | [optional] 
**instructions** | **String** | Detailed instructions for the assignment | [optional] 
**assignmentType** | **String** | Type of assignment (e.g. homework, project) | [optional] 
**courseId** | **String** | Course identifier | [optional] 
**classSectionId** | **String** | Class section identifier (mapped to class_id) | [optional] 
**subjectId** | **String** | Subject identifier | [optional] 
**termId** | **String** | Term identifier | [optional] 
**dueDate** | **String** | Due date in ISO 8601 format | [optional] 
**totalPoints** | **num** | Total points (mapped to max_score) | [optional] 
**status** | **String** | Assignment status (e.g. draft, published) | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


