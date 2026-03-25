# brightpath_api.model.UpdateOnboardingStateDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**persona** | **String** | User persona (e.g. admin, teacher) | [optional] 
**currentStep** | **num** | Current onboarding step number | [optional] 
**completedSteps** | **BuiltList&lt;String&gt;** | List of completed step identifiers | [optional] 
**skippedSteps** | **BuiltList&lt;String&gt;** | List of skipped step identifiers | [optional] 
**metadata** | [**JsonObject**](.md) | Arbitrary metadata for the onboarding state | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


