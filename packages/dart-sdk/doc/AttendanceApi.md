# brightpath_api.api.AttendanceApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**attendanceControllerBulkUpsertEntries**](AttendanceApi.md#attendancecontrollerbulkupsertentries) | **POST** /api/v1/attendance/entries/bulk | Bulk upsert attendance entries for multiple students
[**attendanceControllerCreateRecord**](AttendanceApi.md#attendancecontrollercreaterecord) | **POST** /api/v1/attendance/records | Create an attendance record for a class on a date
[**attendanceControllerFindAllRecords**](AttendanceApi.md#attendancecontrollerfindallrecords) | **GET** /api/v1/attendance/records | List attendance records with optional filters
[**attendanceControllerFindOneRecord**](AttendanceApi.md#attendancecontrollerfindonerecord) | **GET** /api/v1/attendance/records/{id} | Get a single attendance record by ID
[**attendanceControllerGetClassStats**](AttendanceApi.md#attendancecontrollergetclassstats) | **GET** /api/v1/attendance/stats/class/{classId} | Get attendance statistics for a class
[**attendanceControllerGetSchoolStats**](AttendanceApi.md#attendancecontrollergetschoolstats) | **GET** /api/v1/attendance/stats/school | Get school-wide attendance statistics
[**attendanceControllerGetStudentStats**](AttendanceApi.md#attendancecontrollergetstudentstats) | **GET** /api/v1/attendance/stats/student/{studentId} | Get attendance statistics for a specific student
[**attendanceControllerGetTeacherStats**](AttendanceApi.md#attendancecontrollergetteacherstats) | **GET** /api/v1/attendance/stats/teacher/{teacherId} | Get attendance statistics for classes taught by a teacher
[**attendanceControllerGetTrends**](AttendanceApi.md#attendancecontrollergettrends) | **GET** /api/v1/attendance/trends | Get attendance trends over a period
[**attendanceControllerMarkBulkAttendance**](AttendanceApi.md#attendancecontrollermarkbulkattendance) | **POST** /api/v1/attendance/records/bulk | Mark attendance for multiple students at once
[**attendanceControllerRemoveRecord**](AttendanceApi.md#attendancecontrollerremoverecord) | **DELETE** /api/v1/attendance/records/{id} | Delete an attendance record
[**attendanceControllerUpdateRecord**](AttendanceApi.md#attendancecontrollerupdaterecord) | **PATCH** /api/v1/attendance/records/{id} | Update an attendance record
[**attendanceControllerUpsertEntry**](AttendanceApi.md#attendancecontrollerupsertentry) | **POST** /api/v1/attendance/entries | Create or update a single attendance entry for a student


# **attendanceControllerBulkUpsertEntries**
> attendanceControllerBulkUpsertEntries(requestBody)

Bulk upsert attendance entries for multiple students

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final BuiltList<String> requestBody = ; // BuiltList<String> | 

try {
    api.attendanceControllerBulkUpsertEntries(requestBody);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerBulkUpsertEntries: $e\n');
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

# **attendanceControllerCreateRecord**
> attendanceControllerCreateRecord(createAttendanceRecordDto)

Create an attendance record for a class on a date

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final CreateAttendanceRecordDto createAttendanceRecordDto = ; // CreateAttendanceRecordDto | 

try {
    api.attendanceControllerCreateRecord(createAttendanceRecordDto);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerCreateRecord: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAttendanceRecordDto** | [**CreateAttendanceRecordDto**](CreateAttendanceRecordDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **attendanceControllerFindAllRecords**
> attendanceControllerFindAllRecords(classId, date, startDate, endDate)

List attendance records with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String classId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by class ID
final String date = 2026-03-20; // String | Filter by exact date
final String startDate = 2026-03-01; // String | Filter from date (inclusive)
final String endDate = 2026-03-31; // String | Filter to date (inclusive)

try {
    api.attendanceControllerFindAllRecords(classId, date, startDate, endDate);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerFindAllRecords: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**| Filter by class ID | [optional] 
 **date** | **String**| Filter by exact date | [optional] 
 **startDate** | **String**| Filter from date (inclusive) | [optional] 
 **endDate** | **String**| Filter to date (inclusive) | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **attendanceControllerFindOneRecord**
> attendanceControllerFindOneRecord(id)

Get a single attendance record by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.attendanceControllerFindOneRecord(id);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerFindOneRecord: $e\n');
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

# **attendanceControllerGetClassStats**
> attendanceControllerGetClassStats(classId, date)

Get attendance statistics for a class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String classId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String date = 2026-03-20; // String | Date for class stats

try {
    api.attendanceControllerGetClassStats(classId, date);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerGetClassStats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 
 **date** | **String**| Date for class stats | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **attendanceControllerGetSchoolStats**
> attendanceControllerGetSchoolStats(date)

Get school-wide attendance statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String date = 2026-03-20; // String | Date for class stats

try {
    api.attendanceControllerGetSchoolStats(date);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerGetSchoolStats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **date** | **String**| Date for class stats | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **attendanceControllerGetStudentStats**
> attendanceControllerGetStudentStats(studentId, startDate, endDate)

Get attendance statistics for a specific student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String startDate = 2026-01-01; // String | Start date for stats range
final String endDate = 2026-03-31; // String | End date for stats range

try {
    api.attendanceControllerGetStudentStats(studentId, startDate, endDate);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerGetStudentStats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **startDate** | **String**| Start date for stats range | [optional] 
 **endDate** | **String**| End date for stats range | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **attendanceControllerGetTeacherStats**
> attendanceControllerGetTeacherStats(teacherId)

Get attendance statistics for classes taught by a teacher

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String teacherId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.attendanceControllerGetTeacherStats(teacherId);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerGetTeacherStats: $e\n');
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

# **attendanceControllerGetTrends**
> attendanceControllerGetTrends(days)

Get attendance trends over a period

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String days = 30; // String | Number of days to analyze (default: 7)

try {
    api.attendanceControllerGetTrends(days);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerGetTrends: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **days** | **String**| Number of days to analyze (default: 7) | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **attendanceControllerMarkBulkAttendance**
> attendanceControllerMarkBulkAttendance(bulkMarkAttendanceDto)

Mark attendance for multiple students at once

Primary endpoint for the Flutter attendance screen. Marks all listed students with the same status for a class on a date.

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final BulkMarkAttendanceDto bulkMarkAttendanceDto = ; // BulkMarkAttendanceDto | 

try {
    api.attendanceControllerMarkBulkAttendance(bulkMarkAttendanceDto);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerMarkBulkAttendance: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **bulkMarkAttendanceDto** | [**BulkMarkAttendanceDto**](BulkMarkAttendanceDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **attendanceControllerRemoveRecord**
> attendanceControllerRemoveRecord(id)

Delete an attendance record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.attendanceControllerRemoveRecord(id);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerRemoveRecord: $e\n');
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

# **attendanceControllerUpdateRecord**
> attendanceControllerUpdateRecord(id, updateAttendanceRecordDto)

Update an attendance record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateAttendanceRecordDto updateAttendanceRecordDto = ; // UpdateAttendanceRecordDto | 

try {
    api.attendanceControllerUpdateRecord(id, updateAttendanceRecordDto);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerUpdateRecord: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateAttendanceRecordDto** | [**UpdateAttendanceRecordDto**](UpdateAttendanceRecordDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **attendanceControllerUpsertEntry**
> attendanceControllerUpsertEntry(upsertAttendanceEntryDto)

Create or update a single attendance entry for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAttendanceApi();
final UpsertAttendanceEntryDto upsertAttendanceEntryDto = ; // UpsertAttendanceEntryDto | 

try {
    api.attendanceControllerUpsertEntry(upsertAttendanceEntryDto);
} on DioException catch (e) {
    print('Exception when calling AttendanceApi->attendanceControllerUpsertEntry: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **upsertAttendanceEntryDto** | [**UpsertAttendanceEntryDto**](UpsertAttendanceEntryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

