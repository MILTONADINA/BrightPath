# brightpath_api.api.TimetablesApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**timetableControllerAssignTeacher**](TimetablesApi.md#timetablecontrollerassignteacher) | **POST** /api/v1/timetables/assign-teacher | Assign a teacher to a subject and class
[**timetableControllerBulkCreateEntries**](TimetablesApi.md#timetablecontrollerbulkcreateentries) | **POST** /api/v1/timetables/entries/bulk | Bulk create timetable entries
[**timetableControllerCheckConflict**](TimetablesApi.md#timetablecontrollercheckconflict) | **POST** /api/v1/timetables/check-conflict | Check if a proposed time slot conflicts with existing entries
[**timetableControllerCheckSlotConflicts**](TimetablesApi.md#timetablecontrollercheckslotconflicts) | **POST** /api/v1/timetables/check-slot-conflicts | Check slot conflicts (returns string array of conflict descriptions)
[**timetableControllerClearTimetable**](TimetablesApi.md#timetablecontrollercleartimetable) | **POST** /api/v1/timetables/{id}/clear | Remove all entries from a timetable
[**timetableControllerCreate**](TimetablesApi.md#timetablecontrollercreate) | **POST** /api/v1/timetables | Create a timetable
[**timetableControllerCreateEntry**](TimetablesApi.md#timetablecontrollercreateentry) | **POST** /api/v1/timetables/entries | Create a timetable entry (class-subject-teacher-time slot)
[**timetableControllerFindActive**](TimetablesApi.md#timetablecontrollerfindactive) | **GET** /api/v1/timetables/active | Get the currently active timetable
[**timetableControllerFindAll**](TimetablesApi.md#timetablecontrollerfindall) | **GET** /api/v1/timetables | List timetables with optional filters
[**timetableControllerFindEntries**](TimetablesApi.md#timetablecontrollerfindentries) | **GET** /api/v1/timetables/entries | List timetable entries with optional filters
[**timetableControllerFindEntry**](TimetablesApi.md#timetablecontrollerfindentry) | **GET** /api/v1/timetables/entries/{id} | Get a timetable entry by ID
[**timetableControllerFindOne**](TimetablesApi.md#timetablecontrollerfindone) | **GET** /api/v1/timetables/{id} | Get a timetable by ID
[**timetableControllerGetAvailableSlots**](TimetablesApi.md#timetablecontrollergetavailableslots) | **GET** /api/v1/timetables/available-slots | Get available time slots for a class and teacher on a given day
[**timetableControllerGetClassSchedule**](TimetablesApi.md#timetablecontrollergetclassschedule) | **GET** /api/v1/timetables/class/{classSectionId}/schedule | Get a class section&#39;s weekly schedule from the active timetable
[**timetableControllerGetStats**](TimetablesApi.md#timetablecontrollergetstats) | **GET** /api/v1/timetables/stats | Get timetable statistics (coverage, conflicts, etc.)
[**timetableControllerGetTeacherSchedule**](TimetablesApi.md#timetablecontrollergetteacherschedule) | **GET** /api/v1/timetables/teacher/{teacherId}/schedule | Get a teacher&#39;s weekly schedule from the active timetable
[**timetableControllerRemove**](TimetablesApi.md#timetablecontrollerremove) | **DELETE** /api/v1/timetables/{id} | Delete a timetable
[**timetableControllerRemoveEntry**](TimetablesApi.md#timetablecontrollerremoveentry) | **DELETE** /api/v1/timetables/entries/{id} | Delete a timetable entry
[**timetableControllerSetActive**](TimetablesApi.md#timetablecontrollersetactive) | **POST** /api/v1/timetables/{id}/activate | Set a timetable as the active timetable (deactivates others)
[**timetableControllerUpdate**](TimetablesApi.md#timetablecontrollerupdate) | **PATCH** /api/v1/timetables/{id} | Update a timetable
[**timetableControllerUpdateEntry**](TimetablesApi.md#timetablecontrollerupdateentry) | **PATCH** /api/v1/timetables/entries/{id} | Update a timetable entry


# **timetableControllerAssignTeacher**
> timetableControllerAssignTeacher(assignTeacherDto)

Assign a teacher to a subject and class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final AssignTeacherDto assignTeacherDto = ; // AssignTeacherDto | 

try {
    api.timetableControllerAssignTeacher(assignTeacherDto);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerAssignTeacher: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assignTeacherDto** | [**AssignTeacherDto**](AssignTeacherDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerBulkCreateEntries**
> timetableControllerBulkCreateEntries(requestBody)

Bulk create timetable entries

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final BuiltList<String> requestBody = ; // BuiltList<String> | 

try {
    api.timetableControllerBulkCreateEntries(requestBody);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerBulkCreateEntries: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **requestBody** | [**BuiltList&lt;String&gt;**](String.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerCheckConflict**
> timetableControllerCheckConflict(checkConflictDto)

Check if a proposed time slot conflicts with existing entries

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final CheckConflictDto checkConflictDto = ; // CheckConflictDto | 

try {
    api.timetableControllerCheckConflict(checkConflictDto);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerCheckConflict: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **checkConflictDto** | [**CheckConflictDto**](CheckConflictDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerCheckSlotConflicts**
> timetableControllerCheckSlotConflicts(checkSlotConflictsDto)

Check slot conflicts (returns string array of conflict descriptions)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final CheckSlotConflictsDto checkSlotConflictsDto = ; // CheckSlotConflictsDto | 

try {
    api.timetableControllerCheckSlotConflicts(checkSlotConflictsDto);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerCheckSlotConflicts: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **checkSlotConflictsDto** | [**CheckSlotConflictsDto**](CheckSlotConflictsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerClearTimetable**
> timetableControllerClearTimetable(id)

Remove all entries from a timetable

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.timetableControllerClearTimetable(id);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerClearTimetable: $e\n');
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

# **timetableControllerCreate**
> timetableControllerCreate(createTimetableDto)

Create a timetable

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final CreateTimetableDto createTimetableDto = ; // CreateTimetableDto | 

try {
    api.timetableControllerCreate(createTimetableDto);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createTimetableDto** | [**CreateTimetableDto**](CreateTimetableDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerCreateEntry**
> timetableControllerCreateEntry(createTimetableEntryDto)

Create a timetable entry (class-subject-teacher-time slot)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final CreateTimetableEntryDto createTimetableEntryDto = ; // CreateTimetableEntryDto | 

try {
    api.timetableControllerCreateEntry(createTimetableEntryDto);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerCreateEntry: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createTimetableEntryDto** | [**CreateTimetableEntryDto**](CreateTimetableEntryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerFindActive**
> timetableControllerFindActive()

Get the currently active timetable

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();

try {
    api.timetableControllerFindActive();
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerFindActive: $e\n');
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

# **timetableControllerFindAll**
> timetableControllerFindAll(academicYearId, termId, isActive)

List timetables with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String academicYearId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by academic year
final String termId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by term
final String isActive = true; // String | Filter by active status

try {
    api.timetableControllerFindAll(academicYearId, termId, isActive);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **academicYearId** | **String**| Filter by academic year | [optional] 
 **termId** | **String**| Filter by term | [optional] 
 **isActive** | **String**| Filter by active status | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerFindEntries**
> timetableControllerFindEntries(timetableId, classSectionId, teacherId, dayOfWeek)

List timetable entries with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String timetableId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by timetable
final String classSectionId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by class section
final String teacherId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by teacher
final String dayOfWeek = monday; // String | Filter by day of week

try {
    api.timetableControllerFindEntries(timetableId, classSectionId, teacherId, dayOfWeek);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerFindEntries: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **timetableId** | **String**| Filter by timetable | [optional] 
 **classSectionId** | **String**| Filter by class section | [optional] 
 **teacherId** | **String**| Filter by teacher | [optional] 
 **dayOfWeek** | **String**| Filter by day of week | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerFindEntry**
> timetableControllerFindEntry(id)

Get a timetable entry by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.timetableControllerFindEntry(id);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerFindEntry: $e\n');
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

# **timetableControllerFindOne**
> timetableControllerFindOne(id)

Get a timetable by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.timetableControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerFindOne: $e\n');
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

# **timetableControllerGetAvailableSlots**
> timetableControllerGetAvailableSlots(classId, teacherId, dayOfWeek)

Get available time slots for a class and teacher on a given day

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String classId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Class ID
final String teacherId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Teacher ID
final String dayOfWeek = monday; // String | Day of week

try {
    api.timetableControllerGetAvailableSlots(classId, teacherId, dayOfWeek);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerGetAvailableSlots: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**| Class ID | 
 **teacherId** | **String**| Teacher ID | 
 **dayOfWeek** | **String**| Day of week | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerGetClassSchedule**
> timetableControllerGetClassSchedule(classSectionId)

Get a class section's weekly schedule from the active timetable

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String classSectionId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.timetableControllerGetClassSchedule(classSectionId);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerGetClassSchedule: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classSectionId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerGetStats**
> timetableControllerGetStats()

Get timetable statistics (coverage, conflicts, etc.)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();

try {
    api.timetableControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerGetStats: $e\n');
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

# **timetableControllerGetTeacherSchedule**
> timetableControllerGetTeacherSchedule(teacherId)

Get a teacher's weekly schedule from the active timetable

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String teacherId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.timetableControllerGetTeacherSchedule(teacherId);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerGetTeacherSchedule: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **teacherId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerRemove**
> timetableControllerRemove(id)

Delete a timetable

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.timetableControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerRemove: $e\n');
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

# **timetableControllerRemoveEntry**
> timetableControllerRemoveEntry(id)

Delete a timetable entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.timetableControllerRemoveEntry(id);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerRemoveEntry: $e\n');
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

# **timetableControllerSetActive**
> timetableControllerSetActive(id)

Set a timetable as the active timetable (deactivates others)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.timetableControllerSetActive(id);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerSetActive: $e\n');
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

# **timetableControllerUpdate**
> timetableControllerUpdate(id, updateTimetableDto)

Update a timetable

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateTimetableDto updateTimetableDto = ; // UpdateTimetableDto | 

try {
    api.timetableControllerUpdate(id, updateTimetableDto);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerUpdate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateTimetableDto** | [**UpdateTimetableDto**](UpdateTimetableDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **timetableControllerUpdateEntry**
> timetableControllerUpdateEntry(id, updateTimetableEntryDto)

Update a timetable entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTimetablesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateTimetableEntryDto updateTimetableEntryDto = ; // UpdateTimetableEntryDto | 

try {
    api.timetableControllerUpdateEntry(id, updateTimetableEntryDto);
} on DioException catch (e) {
    print('Exception when calling TimetablesApi->timetableControllerUpdateEntry: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateTimetableEntryDto** | [**UpdateTimetableEntryDto**](UpdateTimetableEntryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

