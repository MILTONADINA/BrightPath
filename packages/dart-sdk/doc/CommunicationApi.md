# brightpath_api.api.CommunicationApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**communicationControllerCreateAnnouncement**](CommunicationApi.md#communicationcontrollercreateannouncement) | **POST** /api/v1/communication/announcements | Create a new announcement
[**communicationControllerDeleteAnnouncement**](CommunicationApi.md#communicationcontrollerdeleteannouncement) | **DELETE** /api/v1/communication/announcements/{id} | Delete an announcement
[**communicationControllerDeleteMessage**](CommunicationApi.md#communicationcontrollerdeletemessage) | **DELETE** /api/v1/communication/messages/{id} | Delete a message
[**communicationControllerGetAnnouncement**](CommunicationApi.md#communicationcontrollergetannouncement) | **GET** /api/v1/communication/announcements/{id} | Get a single announcement by ID
[**communicationControllerGetAnnouncements**](CommunicationApi.md#communicationcontrollergetannouncements) | **GET** /api/v1/communication/announcements | List announcements with optional filters
[**communicationControllerGetBroadcasts**](CommunicationApi.md#communicationcontrollergetbroadcasts) | **GET** /api/v1/communication/broadcasts | List sent broadcasts
[**communicationControllerGetMessage**](CommunicationApi.md#communicationcontrollergetmessage) | **GET** /api/v1/communication/messages/{id} | Get a single message by ID
[**communicationControllerGetMessages**](CommunicationApi.md#communicationcontrollergetmessages) | **GET** /api/v1/communication/messages | List messages for the current user with optional filters
[**communicationControllerGetNotifications**](CommunicationApi.md#communicationcontrollergetnotifications) | **GET** /api/v1/communication/notifications | Get notifications for the current user
[**communicationControllerMarkNotificationsRead**](CommunicationApi.md#communicationcontrollermarknotificationsread) | **POST** /api/v1/communication/notifications/mark-read | Mark notifications as read
[**communicationControllerSendBroadcast**](CommunicationApi.md#communicationcontrollersendbroadcast) | **POST** /api/v1/communication/broadcasts | Send a broadcast message to a group (all parents, all teachers, etc.)
[**communicationControllerSendMessage**](CommunicationApi.md#communicationcontrollersendmessage) | **POST** /api/v1/communication/messages | Send a direct message to another user
[**communicationControllerUpdateAnnouncement**](CommunicationApi.md#communicationcontrollerupdateannouncement) | **PATCH** /api/v1/communication/announcements/{id} | Update an announcement
[**communicationControllerUpdateMessage**](CommunicationApi.md#communicationcontrollerupdatemessage) | **PATCH** /api/v1/communication/messages/{id} | Update a message (subject or body)


# **communicationControllerCreateAnnouncement**
> communicationControllerCreateAnnouncement(commCreateAnnouncementDto)

Create a new announcement

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final CommCreateAnnouncementDto commCreateAnnouncementDto = ; // CommCreateAnnouncementDto | 

try {
    api.communicationControllerCreateAnnouncement(commCreateAnnouncementDto);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerCreateAnnouncement: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **commCreateAnnouncementDto** | [**CommCreateAnnouncementDto**](CommCreateAnnouncementDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerDeleteAnnouncement**
> communicationControllerDeleteAnnouncement(id)

Delete an announcement

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.communicationControllerDeleteAnnouncement(id);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerDeleteAnnouncement: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerDeleteMessage**
> communicationControllerDeleteMessage(id)

Delete a message

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.communicationControllerDeleteMessage(id);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerDeleteMessage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerGetAnnouncement**
> communicationControllerGetAnnouncement(id)

Get a single announcement by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.communicationControllerGetAnnouncement(id);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerGetAnnouncement: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerGetAnnouncements**
> communicationControllerGetAnnouncements(type, targetAudience, classId, limit)

List announcements with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final String type = type_example; // String | Filter by announcement type
final String targetAudience = targetAudience_example; // String | Filter by target audience
final String classId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by class ID
final num limit = 8.14; // num | Number of announcements to return

try {
    api.communicationControllerGetAnnouncements(type, targetAudience, classId, limit);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerGetAnnouncements: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **type** | **String**| Filter by announcement type | [optional] 
 **targetAudience** | **String**| Filter by target audience | [optional] 
 **classId** | **String**| Filter by class ID | [optional] 
 **limit** | **num**| Number of announcements to return | [optional] [default to 25]

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerGetBroadcasts**
> communicationControllerGetBroadcasts()

List sent broadcasts

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();

try {
    api.communicationControllerGetBroadcasts();
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerGetBroadcasts: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerGetMessage**
> communicationControllerGetMessage(id)

Get a single message by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.communicationControllerGetMessage(id);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerGetMessage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerGetMessages**
> communicationControllerGetMessages(type, status, limit, offset)

List messages for the current user with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final String type = type_example; // String | Filter by message type
final String status = status_example; // String | Filter by read status
final num limit = 8.14; // num | Number of messages to return
final num offset = 8.14; // num | Offset for pagination

try {
    api.communicationControllerGetMessages(type, status, limit, offset);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerGetMessages: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **type** | **String**| Filter by message type | [optional] 
 **status** | **String**| Filter by read status | [optional] 
 **limit** | **num**| Number of messages to return | [optional] [default to 25]
 **offset** | **num**| Offset for pagination | [optional] [default to 0]

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerGetNotifications**
> communicationControllerGetNotifications()

Get notifications for the current user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();

try {
    api.communicationControllerGetNotifications();
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerGetNotifications: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerMarkNotificationsRead**
> communicationControllerMarkNotificationsRead(markNotificationsReadDto)

Mark notifications as read

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final MarkNotificationsReadDto markNotificationsReadDto = ; // MarkNotificationsReadDto | 

try {
    api.communicationControllerMarkNotificationsRead(markNotificationsReadDto);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerMarkNotificationsRead: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **markNotificationsReadDto** | [**MarkNotificationsReadDto**](MarkNotificationsReadDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerSendBroadcast**
> communicationControllerSendBroadcast(commCreateBroadcastDto)

Send a broadcast message to a group (all parents, all teachers, etc.)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final CommCreateBroadcastDto commCreateBroadcastDto = ; // CommCreateBroadcastDto | 

try {
    api.communicationControllerSendBroadcast(commCreateBroadcastDto);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerSendBroadcast: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **commCreateBroadcastDto** | [**CommCreateBroadcastDto**](CommCreateBroadcastDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerSendMessage**
> communicationControllerSendMessage(commCreateMessageDto)

Send a direct message to another user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final CommCreateMessageDto commCreateMessageDto = ; // CommCreateMessageDto | 

try {
    api.communicationControllerSendMessage(commCreateMessageDto);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerSendMessage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **commCreateMessageDto** | [**CommCreateMessageDto**](CommCreateMessageDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerUpdateAnnouncement**
> communicationControllerUpdateAnnouncement(id, commUpdateAnnouncementDto)

Update an announcement

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CommUpdateAnnouncementDto commUpdateAnnouncementDto = ; // CommUpdateAnnouncementDto | 

try {
    api.communicationControllerUpdateAnnouncement(id, commUpdateAnnouncementDto);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerUpdateAnnouncement: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **commUpdateAnnouncementDto** | [**CommUpdateAnnouncementDto**](CommUpdateAnnouncementDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **communicationControllerUpdateMessage**
> communicationControllerUpdateMessage(id, commUpdateMessageDto)

Update a message (subject or body)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCommunicationApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CommUpdateMessageDto commUpdateMessageDto = ; // CommUpdateMessageDto | 

try {
    api.communicationControllerUpdateMessage(id, commUpdateMessageDto);
} on DioException catch (e) {
    print('Exception when calling CommunicationApi->communicationControllerUpdateMessage: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **commUpdateMessageDto** | [**CommUpdateMessageDto**](CommUpdateMessageDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

