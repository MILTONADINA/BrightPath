# brightpath_api.model.BulkNotificationItemDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**tenantId** | **String** | Tenant ID | 
**userId** | **String** | Recipient user ID | 
**title** | **String** | Notification title | 
**message** | **String** | Notification message body | 
**type** | **String** | Notification type | [optional] [default to 'info']
**metadata** | [**JsonObject**](.md) | Additional metadata (e.g., link, entity_id) | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


