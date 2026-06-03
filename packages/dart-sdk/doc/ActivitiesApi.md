# brightpath_api.api.ActivitiesApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**activitiesControllerAssignStudentToHouse**](ActivitiesApi.md#activitiescontrollerassignstudenttohouse) | **POST** /api/v1/activities/houses/assign | Assign a student to a house for an academic year
[**activitiesControllerAwardHousePoints**](ActivitiesApi.md#activitiescontrollerawardhousepoints) | **POST** /api/v1/activities/houses/{houseId}/points | Award points to a house
[**activitiesControllerCancelSession**](ActivitiesApi.md#activitiescontrollercancelsession) | **POST** /api/v1/activities/sessions/{id}/cancel | Cancel a session with reason
[**activitiesControllerCreateActivity**](ActivitiesApi.md#activitiescontrollercreateactivity) | **POST** /api/v1/activities | Create an extracurricular activity
[**activitiesControllerCreateHouse**](ActivitiesApi.md#activitiescontrollercreatehouse) | **POST** /api/v1/activities/houses | Create a house
[**activitiesControllerCreateSession**](ActivitiesApi.md#activitiescontrollercreatesession) | **POST** /api/v1/activities/{activityId}/sessions | Create a session for an activity
[**activitiesControllerCreateSportsEvent**](ActivitiesApi.md#activitiescontrollercreatesportsevent) | **POST** /api/v1/activities/sports/events | Create a sports event
[**activitiesControllerCreateSportsTeam**](ActivitiesApi.md#activitiescontrollercreatesportsteam) | **POST** /api/v1/activities/sports/teams | Create a sports team
[**activitiesControllerDeductHousePoints**](ActivitiesApi.md#activitiescontrollerdeducthousepoints) | **POST** /api/v1/activities/houses/{houseId}/deduct | Deduct points from a house
[**activitiesControllerDeleteActivity**](ActivitiesApi.md#activitiescontrollerdeleteactivity) | **DELETE** /api/v1/activities/{id} | Delete an activity
[**activitiesControllerEnrollStudent**](ActivitiesApi.md#activitiescontrollerenrollstudent) | **POST** /api/v1/activities/{activityId}/enroll | Enroll a student in an activity
[**activitiesControllerFindActivity**](ActivitiesApi.md#activitiescontrollerfindactivity) | **GET** /api/v1/activities/{id} | Get activity by ID
[**activitiesControllerFindAllActivities**](ActivitiesApi.md#activitiescontrollerfindallactivities) | **GET** /api/v1/activities | List activities with optional filters
[**activitiesControllerFindHouses**](ActivitiesApi.md#activitiescontrollerfindhouses) | **GET** /api/v1/activities/houses/list | List all houses
[**activitiesControllerFindParticipation**](ActivitiesApi.md#activitiescontrollerfindparticipation) | **GET** /api/v1/activities/participation/list | List participation records with filters
[**activitiesControllerFindSessions**](ActivitiesApi.md#activitiescontrollerfindsessions) | **GET** /api/v1/activities/sessions/list | List activity sessions with optional filters
[**activitiesControllerGetLeaderboard**](ActivitiesApi.md#activitiescontrollergetleaderboard) | **GET** /api/v1/activities/houses/leaderboard | Get house points leaderboard
[**activitiesControllerGetPointsHistory**](ActivitiesApi.md#activitiescontrollergetpointshistory) | **GET** /api/v1/activities/houses/{houseId}/points-history | Get points history for a house
[**activitiesControllerGetSportsEvents**](ActivitiesApi.md#activitiescontrollergetsportsevents) | **GET** /api/v1/activities/sports/events | List sports events
[**activitiesControllerGetSportsStats**](ActivitiesApi.md#activitiescontrollergetsportsstats) | **GET** /api/v1/activities/sports/stats | Get sports statistics
[**activitiesControllerGetSportsTeams**](ActivitiesApi.md#activitiescontrollergetsportsteams) | **GET** /api/v1/activities/sports/teams | List sports teams
[**activitiesControllerGetStats**](ActivitiesApi.md#activitiescontrollergetstats) | **GET** /api/v1/activities/stats/overview | Get activities statistics overview
[**activitiesControllerGetStudentActivities**](ActivitiesApi.md#activitiescontrollergetstudentactivities) | **GET** /api/v1/activities/students/{studentId} | Get all activities for a specific student
[**activitiesControllerRecordSessionAttendance**](ActivitiesApi.md#activitiescontrollerrecordsessionattendance) | **POST** /api/v1/activities/sessions/{id}/attendance | Record attendance for a session
[**activitiesControllerUnenrollStudent**](ActivitiesApi.md#activitiescontrollerunenrollstudent) | **DELETE** /api/v1/activities/participation/{id} | Remove a student from an activity
[**activitiesControllerUpdateActivity**](ActivitiesApi.md#activitiescontrollerupdateactivity) | **PATCH** /api/v1/activities/{id} | Update an activity
[**activitiesControllerUpdateHouse**](ActivitiesApi.md#activitiescontrollerupdatehouse) | **PATCH** /api/v1/activities/houses/{id} | Update a house
[**activitiesControllerUpdateParticipation**](ActivitiesApi.md#activitiescontrollerupdateparticipation) | **PATCH** /api/v1/activities/participation/{id} | Update participation details (role, status)
[**activitiesControllerUpdateSession**](ActivitiesApi.md#activitiescontrollerupdatesession) | **PATCH** /api/v1/activities/sessions/{id} | Update a session
[**activitiesControllerUpdateSportsEvent**](ActivitiesApi.md#activitiescontrollerupdatesportsevent) | **PATCH** /api/v1/activities/sports/events/{id} | Update a sports event result/score


# **activitiesControllerAssignStudentToHouse**
> activitiesControllerAssignStudentToHouse(assignStudentToHouseDto)

Assign a student to a house for an academic year

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final AssignStudentToHouseDto assignStudentToHouseDto = ; // AssignStudentToHouseDto | 

try {
    api.activitiesControllerAssignStudentToHouse(assignStudentToHouseDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerAssignStudentToHouse: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assignStudentToHouseDto** | [**AssignStudentToHouseDto**](AssignStudentToHouseDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerAwardHousePoints**
> activitiesControllerAwardHousePoints(houseId, awardHousePointsDto)

Award points to a house

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String houseId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final AwardHousePointsDto awardHousePointsDto = ; // AwardHousePointsDto | 

try {
    api.activitiesControllerAwardHousePoints(houseId, awardHousePointsDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerAwardHousePoints: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **houseId** | **String**|  | 
 **awardHousePointsDto** | [**AwardHousePointsDto**](AwardHousePointsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerCancelSession**
> activitiesControllerCancelSession(id, cancelSessionDto)

Cancel a session with reason

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CancelSessionDto cancelSessionDto = ; // CancelSessionDto | 

try {
    api.activitiesControllerCancelSession(id, cancelSessionDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerCancelSession: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **cancelSessionDto** | [**CancelSessionDto**](CancelSessionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerCreateActivity**
> activitiesControllerCreateActivity(createActivityDto)

Create an extracurricular activity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final CreateActivityDto createActivityDto = ; // CreateActivityDto | 

try {
    api.activitiesControllerCreateActivity(createActivityDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerCreateActivity: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createActivityDto** | [**CreateActivityDto**](CreateActivityDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerCreateHouse**
> activitiesControllerCreateHouse(createHouseDto)

Create a house

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final CreateHouseDto createHouseDto = ; // CreateHouseDto | 

try {
    api.activitiesControllerCreateHouse(createHouseDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerCreateHouse: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createHouseDto** | [**CreateHouseDto**](CreateHouseDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerCreateSession**
> activitiesControllerCreateSession(activityId, createSessionDto)

Create a session for an activity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String activityId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CreateSessionDto createSessionDto = ; // CreateSessionDto | 

try {
    api.activitiesControllerCreateSession(activityId, createSessionDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerCreateSession: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **activityId** | **String**|  | 
 **createSessionDto** | [**CreateSessionDto**](CreateSessionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerCreateSportsEvent**
> activitiesControllerCreateSportsEvent(createSportsEventDto)

Create a sports event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final CreateSportsEventDto createSportsEventDto = ; // CreateSportsEventDto | 

try {
    api.activitiesControllerCreateSportsEvent(createSportsEventDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerCreateSportsEvent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createSportsEventDto** | [**CreateSportsEventDto**](CreateSportsEventDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerCreateSportsTeam**
> activitiesControllerCreateSportsTeam(createSportsTeamDto)

Create a sports team

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final CreateSportsTeamDto createSportsTeamDto = ; // CreateSportsTeamDto | 

try {
    api.activitiesControllerCreateSportsTeam(createSportsTeamDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerCreateSportsTeam: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createSportsTeamDto** | [**CreateSportsTeamDto**](CreateSportsTeamDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerDeductHousePoints**
> activitiesControllerDeductHousePoints(houseId, awardHousePointsDto)

Deduct points from a house

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String houseId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final AwardHousePointsDto awardHousePointsDto = ; // AwardHousePointsDto | 

try {
    api.activitiesControllerDeductHousePoints(houseId, awardHousePointsDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerDeductHousePoints: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **houseId** | **String**|  | 
 **awardHousePointsDto** | [**AwardHousePointsDto**](AwardHousePointsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerDeleteActivity**
> activitiesControllerDeleteActivity(id)

Delete an activity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.activitiesControllerDeleteActivity(id);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerDeleteActivity: $e\n');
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

# **activitiesControllerEnrollStudent**
> activitiesControllerEnrollStudent(activityId, enrollStudentDto)

Enroll a student in an activity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String activityId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final EnrollStudentDto enrollStudentDto = ; // EnrollStudentDto | 

try {
    api.activitiesControllerEnrollStudent(activityId, enrollStudentDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerEnrollStudent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **activityId** | **String**|  | 
 **enrollStudentDto** | [**EnrollStudentDto**](EnrollStudentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerFindActivity**
> activitiesControllerFindActivity(id)

Get activity by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.activitiesControllerFindActivity(id);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerFindActivity: $e\n');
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

# **activitiesControllerFindAllActivities**
> activitiesControllerFindAllActivities(category, status, search)

List activities with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String category = category_example; // String | Filter by category
final String status = status_example; // String | Filter by status
final String search = search_example; // String | Search by name

try {
    api.activitiesControllerFindAllActivities(category, status, search);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerFindAllActivities: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **category** | **String**| Filter by category | [optional] 
 **status** | **String**| Filter by status | [optional] 
 **search** | **String**| Search by name | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerFindHouses**
> activitiesControllerFindHouses()

List all houses

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();

try {
    api.activitiesControllerFindHouses();
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerFindHouses: $e\n');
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

# **activitiesControllerFindParticipation**
> activitiesControllerFindParticipation(activityId, studentId, status)

List participation records with filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String activityId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by activity
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by student
final String status = status_example; // String | Filter by status

try {
    api.activitiesControllerFindParticipation(activityId, studentId, status);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerFindParticipation: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **activityId** | **String**| Filter by activity | [optional] 
 **studentId** | **String**| Filter by student | [optional] 
 **status** | **String**| Filter by status | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerFindSessions**
> activitiesControllerFindSessions(activityId, fromDate, toDate, upcoming)

List activity sessions with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String activityId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by activity
final String fromDate = fromDate_example; // String | From date
final String toDate = toDate_example; // String | To date
final String upcoming = true; // String | Upcoming only

try {
    api.activitiesControllerFindSessions(activityId, fromDate, toDate, upcoming);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerFindSessions: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **activityId** | **String**| Filter by activity | [optional] 
 **fromDate** | **String**| From date | [optional] 
 **toDate** | **String**| To date | [optional] 
 **upcoming** | **String**| Upcoming only | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerGetLeaderboard**
> activitiesControllerGetLeaderboard(academicYearId)

Get house points leaderboard

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String academicYearId = academicYearId_example; // String | 

try {
    api.activitiesControllerGetLeaderboard(academicYearId);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerGetLeaderboard: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **academicYearId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerGetPointsHistory**
> activitiesControllerGetPointsHistory(houseId)

Get points history for a house

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String houseId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.activitiesControllerGetPointsHistory(houseId);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerGetPointsHistory: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **houseId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerGetSportsEvents**
> activitiesControllerGetSportsEvents(upcoming, limit)

List sports events

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String upcoming = true; // String | Upcoming events only
final String limit = 15; // String | Limit results

try {
    api.activitiesControllerGetSportsEvents(upcoming, limit);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerGetSportsEvents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **upcoming** | **String**| Upcoming events only | [optional] 
 **limit** | **String**| Limit results | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerGetSportsStats**
> activitiesControllerGetSportsStats()

Get sports statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();

try {
    api.activitiesControllerGetSportsStats();
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerGetSportsStats: $e\n');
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

# **activitiesControllerGetSportsTeams**
> activitiesControllerGetSportsTeams()

List sports teams

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();

try {
    api.activitiesControllerGetSportsTeams();
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerGetSportsTeams: $e\n');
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

# **activitiesControllerGetStats**
> activitiesControllerGetStats()

Get activities statistics overview

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();

try {
    api.activitiesControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerGetStats: $e\n');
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

# **activitiesControllerGetStudentActivities**
> activitiesControllerGetStudentActivities(studentId)

Get all activities for a specific student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.activitiesControllerGetStudentActivities(studentId);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerGetStudentActivities: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerRecordSessionAttendance**
> activitiesControllerRecordSessionAttendance(id, recordSessionAttendanceDto)

Record attendance for a session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final RecordSessionAttendanceDto recordSessionAttendanceDto = ; // RecordSessionAttendanceDto | 

try {
    api.activitiesControllerRecordSessionAttendance(id, recordSessionAttendanceDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerRecordSessionAttendance: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **recordSessionAttendanceDto** | [**RecordSessionAttendanceDto**](RecordSessionAttendanceDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerUnenrollStudent**
> activitiesControllerUnenrollStudent(id)

Remove a student from an activity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.activitiesControllerUnenrollStudent(id);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerUnenrollStudent: $e\n');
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

# **activitiesControllerUpdateActivity**
> activitiesControllerUpdateActivity(id, updateActivityDto)

Update an activity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateActivityDto updateActivityDto = ; // UpdateActivityDto | 

try {
    api.activitiesControllerUpdateActivity(id, updateActivityDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerUpdateActivity: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateActivityDto** | [**UpdateActivityDto**](UpdateActivityDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerUpdateHouse**
> activitiesControllerUpdateHouse(id, updateHouseDto)

Update a house

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateHouseDto updateHouseDto = ; // UpdateHouseDto | 

try {
    api.activitiesControllerUpdateHouse(id, updateHouseDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerUpdateHouse: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateHouseDto** | [**UpdateHouseDto**](UpdateHouseDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerUpdateParticipation**
> activitiesControllerUpdateParticipation(id, updateParticipationDto)

Update participation details (role, status)

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateParticipationDto updateParticipationDto = ; // UpdateParticipationDto | 

try {
    api.activitiesControllerUpdateParticipation(id, updateParticipationDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerUpdateParticipation: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateParticipationDto** | [**UpdateParticipationDto**](UpdateParticipationDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerUpdateSession**
> activitiesControllerUpdateSession(id, updateSessionDto)

Update a session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateSessionDto updateSessionDto = ; // UpdateSessionDto | 

try {
    api.activitiesControllerUpdateSession(id, updateSessionDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerUpdateSession: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateSessionDto** | [**UpdateSessionDto**](UpdateSessionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **activitiesControllerUpdateSportsEvent**
> activitiesControllerUpdateSportsEvent(id, updateSportsEventDto)

Update a sports event result/score

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getActivitiesApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateSportsEventDto updateSportsEventDto = ; // UpdateSportsEventDto | 

try {
    api.activitiesControllerUpdateSportsEvent(id, updateSportsEventDto);
} on DioException catch (e) {
    print('Exception when calling ActivitiesApi->activitiesControllerUpdateSportsEvent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateSportsEventDto** | [**UpdateSportsEventDto**](UpdateSportsEventDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

