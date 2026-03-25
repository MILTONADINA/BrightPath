# brightpath_api.api.CalendarApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**calendarControllerCheckConflicts**](CalendarApi.md#calendarcontrollercheckconflicts) | **POST** /api/v1/calendar/conflicts/check | Check for scheduling conflicts for given attendees and time range
[**calendarControllerCreateAcademicYearCalendar**](CalendarApi.md#calendarcontrollercreateacademicyearcalendar) | **POST** /api/v1/calendar/academic-year | Create academic year calendar with terms
[**calendarControllerCreateEvent**](CalendarApi.md#calendarcontrollercreateevent) | **POST** /api/v1/calendar/events | Create a calendar event
[**calendarControllerDeleteEvent**](CalendarApi.md#calendarcontrollerdeleteevent) | **DELETE** /api/v1/calendar/events/{id} | Delete a calendar event
[**calendarControllerExportToICal**](CalendarApi.md#calendarcontrollerexporttoical) | **GET** /api/v1/calendar/export/ical | Export calendar events as iCal (.ics) file
[**calendarControllerGetEvents**](CalendarApi.md#calendarcontrollergetevents) | **GET** /api/v1/calendar/events | List calendar events with optional date range and type filter
[**calendarControllerGetUpcomingEvents**](CalendarApi.md#calendarcontrollergetupcomingevents) | **GET** /api/v1/calendar/events/upcoming | Get upcoming events
[**calendarControllerUpdateEvent**](CalendarApi.md#calendarcontrollerupdateevent) | **PUT** /api/v1/calendar/events/{id} | Update a calendar event


# **calendarControllerCheckConflicts**
> calendarControllerCheckConflicts(checkConflictsDto)

Check for scheduling conflicts for given attendees and time range

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCalendarApi();
final CheckConflictsDto checkConflictsDto = ; // CheckConflictsDto | 

try {
    api.calendarControllerCheckConflicts(checkConflictsDto);
} on DioException catch (e) {
    print('Exception when calling CalendarApi->calendarControllerCheckConflicts: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **checkConflictsDto** | [**CheckConflictsDto**](CheckConflictsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **calendarControllerCreateAcademicYearCalendar**
> calendarControllerCreateAcademicYearCalendar(createAcademicYearCalendarDto)

Create academic year calendar with terms

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCalendarApi();
final CreateAcademicYearCalendarDto createAcademicYearCalendarDto = ; // CreateAcademicYearCalendarDto | 

try {
    api.calendarControllerCreateAcademicYearCalendar(createAcademicYearCalendarDto);
} on DioException catch (e) {
    print('Exception when calling CalendarApi->calendarControllerCreateAcademicYearCalendar: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAcademicYearCalendarDto** | [**CreateAcademicYearCalendarDto**](CreateAcademicYearCalendarDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **calendarControllerCreateEvent**
> calendarControllerCreateEvent(createCalendarEventDto)

Create a calendar event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCalendarApi();
final CreateCalendarEventDto createCalendarEventDto = ; // CreateCalendarEventDto | 

try {
    api.calendarControllerCreateEvent(createCalendarEventDto);
} on DioException catch (e) {
    print('Exception when calling CalendarApi->calendarControllerCreateEvent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createCalendarEventDto** | [**CreateCalendarEventDto**](CreateCalendarEventDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **calendarControllerDeleteEvent**
> calendarControllerDeleteEvent(id)

Delete a calendar event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCalendarApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.calendarControllerDeleteEvent(id);
} on DioException catch (e) {
    print('Exception when calling CalendarApi->calendarControllerDeleteEvent: $e\n');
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

# **calendarControllerExportToICal**
> calendarControllerExportToICal(startDate, endDate)

Export calendar events as iCal (.ics) file

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCalendarApi();
final String startDate = 2026-01-01; // String | Export start date
final String endDate = 2026-12-31; // String | Export end date

try {
    api.calendarControllerExportToICal(startDate, endDate);
} on DioException catch (e) {
    print('Exception when calling CalendarApi->calendarControllerExportToICal: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **startDate** | **String**| Export start date | 
 **endDate** | **String**| Export end date | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **calendarControllerGetEvents**
> calendarControllerGetEvents(startDate, endDate, type)

List calendar events with optional date range and type filter

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCalendarApi();
final String startDate = 2026-03-01; // String | Start of date range
final String endDate = 2026-03-31; // String | End of date range
final String type = type_example; // String | Filter by event type

try {
    api.calendarControllerGetEvents(startDate, endDate, type);
} on DioException catch (e) {
    print('Exception when calling CalendarApi->calendarControllerGetEvents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **startDate** | **String**| Start of date range | [optional] 
 **endDate** | **String**| End of date range | [optional] 
 **type** | **String**| Filter by event type | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **calendarControllerGetUpcomingEvents**
> calendarControllerGetUpcomingEvents(limit)

Get upcoming events

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCalendarApi();
final num limit = 8.14; // num | Max number of upcoming events

try {
    api.calendarControllerGetUpcomingEvents(limit);
} on DioException catch (e) {
    print('Exception when calling CalendarApi->calendarControllerGetUpcomingEvents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **num**| Max number of upcoming events | [optional] [default to 10]

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **calendarControllerUpdateEvent**
> calendarControllerUpdateEvent(id, updateCalendarEventDto)

Update a calendar event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getCalendarApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateCalendarEventDto updateCalendarEventDto = ; // UpdateCalendarEventDto | 

try {
    api.calendarControllerUpdateEvent(id, updateCalendarEventDto);
} on DioException catch (e) {
    print('Exception when calling CalendarApi->calendarControllerUpdateEvent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateCalendarEventDto** | [**UpdateCalendarEventDto**](UpdateCalendarEventDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

