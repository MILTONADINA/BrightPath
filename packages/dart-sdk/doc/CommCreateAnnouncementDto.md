# brightpath_api.model.CommCreateAnnouncementDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**title** | **String** | Announcement title | 
**content** | **String** | Announcement content/body | 
**targetAudience** | **String** | Target audience | [optional] [default to 'all']
**classId** | **String** | Target class ID (if class-specific) | [optional] 
**priority** | **String** | Priority level | [optional] [default to 'normal']
**expiresAt** | **String** | Expiry date (announcement hidden after this) | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


