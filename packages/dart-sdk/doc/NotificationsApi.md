# brightpath_api.api.NotificationsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**notificationControllerCreateBulk**](NotificationsApi.md#notificationcontrollercreatebulk) | **POST** /api/v1/notifications/bulk | Send a batch of notifications to multiple users
[**notificationControllerDeleteNotification**](NotificationsApi.md#notificationcontrollerdeletenotification) | **DELETE** /api/v1/notifications/{id} | Delete a notification
[**notificationControllerGetMyPreferences**](NotificationsApi.md#notificationcontrollergetmypreferences) | **GET** /api/v1/notifications/preferences | Get current user&#39;s notification preferences
[**notificationControllerGetNotifications**](NotificationsApi.md#notificationcontrollergetnotifications) | **GET** /api/v1/notifications | List notifications for the current user
[**notificationControllerGetUnreadCount**](NotificationsApi.md#notificationcontrollergetunreadcount) | **GET** /api/v1/notifications/unread-count | Get count of unread notifications
[**notificationControllerMarkAllAsRead**](NotificationsApi.md#notificationcontrollermarkallasread) | **POST** /api/v1/notifications/read-all | Mark all notifications as read for the current user
[**notificationControllerMarkAsRead**](NotificationsApi.md#notificationcontrollermarkasread) | **POST** /api/v1/notifications/{id}/read | Mark a single notification as read
[**notificationControllerNotifyGradeRelease**](NotificationsApi.md#notificationcontrollernotifygraderelease) | **POST** /api/v1/notifications/grade-release | Fan-out grade release notifications to all students/parents in a class
[**notificationControllerUpdateMyPreferences**](NotificationsApi.md#notificationcontrollerupdatemypreferences) | **PATCH** /api/v1/notifications/preferences | Update notification preferences (channels and types)


# **notificationControllerCreateBulk**
> notificationControllerCreateBulk(createBulkNotificationsDto)

Send a batch of notifications to multiple users

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();
final CreateBulkNotificationsDto createBulkNotificationsDto = ; // CreateBulkNotificationsDto | 

try {
    api.notificationControllerCreateBulk(createBulkNotificationsDto);
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerCreateBulk: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createBulkNotificationsDto** | [**CreateBulkNotificationsDto**](CreateBulkNotificationsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **notificationControllerDeleteNotification**
> notificationControllerDeleteNotification(id)

Delete a notification

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.notificationControllerDeleteNotification(id);
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerDeleteNotification: $e\n');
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

# **notificationControllerGetMyPreferences**
> notificationControllerGetMyPreferences()

Get current user's notification preferences

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();

try {
    api.notificationControllerGetMyPreferences();
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerGetMyPreferences: $e\n');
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

# **notificationControllerGetNotifications**
> notificationControllerGetNotifications(limit, unreadOnly)

List notifications for the current user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();
final num limit = 8.14; // num | Max notifications to return
final String unreadOnly = true; // String | Filter to unread only

try {
    api.notificationControllerGetNotifications(limit, unreadOnly);
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerGetNotifications: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **num**| Max notifications to return | [optional] [default to 25]
 **unreadOnly** | **String**| Filter to unread only | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **notificationControllerGetUnreadCount**
> NotificationControllerGetUnreadCount200Response notificationControllerGetUnreadCount()

Get count of unread notifications

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();

try {
    final response = api.notificationControllerGetUnreadCount();
    print(response);
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerGetUnreadCount: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

[**NotificationControllerGetUnreadCount200Response**](NotificationControllerGetUnreadCount200Response.md)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: application/json

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **notificationControllerMarkAllAsRead**
> notificationControllerMarkAllAsRead()

Mark all notifications as read for the current user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();

try {
    api.notificationControllerMarkAllAsRead();
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerMarkAllAsRead: $e\n');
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

# **notificationControllerMarkAsRead**
> notificationControllerMarkAsRead(id)

Mark a single notification as read

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.notificationControllerMarkAsRead(id);
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerMarkAsRead: $e\n');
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

# **notificationControllerNotifyGradeRelease**
> NotificationControllerNotifyGradeRelease200Response notificationControllerNotifyGradeRelease(notifyGradeReleaseDto)

Fan-out grade release notifications to all students/parents in a class

Creates individual notifications for each student and parent in the class when grades are released for an assessment.

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();
final NotifyGradeReleaseDto notifyGradeReleaseDto = ; // NotifyGradeReleaseDto | 

try {
    final response = api.notificationControllerNotifyGradeRelease(notifyGradeReleaseDto);
    print(response);
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerNotifyGradeRelease: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **notifyGradeReleaseDto** | [**NotifyGradeReleaseDto**](NotifyGradeReleaseDto.md)|  | 

### Return type

[**NotificationControllerNotifyGradeRelease200Response**](NotificationControllerNotifyGradeRelease200Response.md)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **notificationControllerUpdateMyPreferences**
> notificationControllerUpdateMyPreferences(updateNotificationPreferencesDto)

Update notification preferences (channels and types)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getNotificationsApi();
final UpdateNotificationPreferencesDto updateNotificationPreferencesDto = ; // UpdateNotificationPreferencesDto | 

try {
    api.notificationControllerUpdateMyPreferences(updateNotificationPreferencesDto);
} on DioException catch (e) {
    print('Exception when calling NotificationsApi->notificationControllerUpdateMyPreferences: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **updateNotificationPreferencesDto** | [**UpdateNotificationPreferencesDto**](UpdateNotificationPreferencesDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

