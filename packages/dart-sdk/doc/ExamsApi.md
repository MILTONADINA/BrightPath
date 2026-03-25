# brightpath_api.api.ExamsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**examsControllerAssignInvigilator**](ExamsApi.md#examscontrollerassigninvigilator) | **POST** /api/v1/exams/invigilators | Assign an invigilator to an exam
[**examsControllerCreateSession**](ExamsApi.md#examscontrollercreatesession) | **POST** /api/v1/exams/sessions | Create an exam session
[**examsControllerCreateTimetableEntry**](ExamsApi.md#examscontrollercreatetimetableentry) | **POST** /api/v1/exams/timetable | Create an exam timetable entry
[**examsControllerFindAllSessions**](ExamsApi.md#examscontrollerfindallsessions) | **GET** /api/v1/exams/sessions | List exam sessions
[**examsControllerFindOneSession**](ExamsApi.md#examscontrollerfindonesession) | **GET** /api/v1/exams/sessions/{id} | Get exam session by ID
[**examsControllerGeneratePdfReport**](ExamsApi.md#examscontrollergeneratepdfreport) | **POST** /api/v1/exams/reports/pdf | Generate a PDF exam report
[**examsControllerGenerateSeating**](ExamsApi.md#examscontrollergenerateseating) | **POST** /api/v1/exams/seating/generate | Auto-generate seating arrangement for an exam
[**examsControllerGetClassSections**](ExamsApi.md#examscontrollergetclasssections) | **GET** /api/v1/exams/completeness/class-sections | Get class sections for completeness check
[**examsControllerGetClasses**](ExamsApi.md#examscontrollergetclasses) | **GET** /api/v1/exams/completeness/classes | Get available classes for completeness check
[**examsControllerGetExamReportStats**](ExamsApi.md#examscontrollergetexamreportstats) | **GET** /api/v1/exams/reports/stats | Get exam report statistics
[**examsControllerGetGradeCompleteness**](ExamsApi.md#examscontrollergetgradecompleteness) | **GET** /api/v1/exams/completeness/data | Get grade completeness data for a term
[**examsControllerGetInvigilatorAssignments**](ExamsApi.md#examscontrollergetinvigilatorassignments) | **GET** /api/v1/exams/timetable/{id}/invigilators | Get invigilator assignments for a timetable entry
[**examsControllerGetMissingGrades**](ExamsApi.md#examscontrollergetmissinggrades) | **GET** /api/v1/exams/completeness/missing | Get list of missing grades for an assessment/subject/class
[**examsControllerGetSeating**](ExamsApi.md#examscontrollergetseating) | **GET** /api/v1/exams/timetable/{id}/seating | Get seating arrangement for a timetable entry
[**examsControllerGetStaffSchedule**](ExamsApi.md#examscontrollergetstaffschedule) | **GET** /api/v1/exams/staff/{staffId}/schedule | Get invigilation schedule for a staff member
[**examsControllerGetStatistics**](ExamsApi.md#examscontrollergetstatistics) | **GET** /api/v1/exams/sessions/{id}/statistics | Get statistics for an exam session
[**examsControllerGetStudentSeating**](ExamsApi.md#examscontrollergetstudentseating) | **GET** /api/v1/exams/student/{studentId}/seating | Get seating assignment for a specific student
[**examsControllerGetSubjects**](ExamsApi.md#examscontrollergetsubjects) | **GET** /api/v1/exams/completeness/subjects | Get available subjects for completeness check
[**examsControllerGetTerms**](ExamsApi.md#examscontrollergetterms) | **GET** /api/v1/exams/completeness/terms | Get available terms for completeness check
[**examsControllerGetTimetable**](ExamsApi.md#examscontrollergettimetable) | **GET** /api/v1/exams/sessions/{id}/timetable | Get exam timetable for a session
[**examsControllerUpdateSession**](ExamsApi.md#examscontrollerupdatesession) | **PATCH** /api/v1/exams/sessions/{id} | Update an exam session


# **examsControllerAssignInvigilator**
> examsControllerAssignInvigilator(assignInvigilatorDto)

Assign an invigilator to an exam

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final AssignInvigilatorDto assignInvigilatorDto = ; // AssignInvigilatorDto | 

try {
    api.examsControllerAssignInvigilator(assignInvigilatorDto);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerAssignInvigilator: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assignInvigilatorDto** | [**AssignInvigilatorDto**](AssignInvigilatorDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerCreateSession**
> examsControllerCreateSession(createExamSessionDto)

Create an exam session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final CreateExamSessionDto createExamSessionDto = ; // CreateExamSessionDto | 

try {
    api.examsControllerCreateSession(createExamSessionDto);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerCreateSession: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createExamSessionDto** | [**CreateExamSessionDto**](CreateExamSessionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerCreateTimetableEntry**
> examsControllerCreateTimetableEntry(createExamTimetableEntryDto)

Create an exam timetable entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final CreateExamTimetableEntryDto createExamTimetableEntryDto = ; // CreateExamTimetableEntryDto | 

try {
    api.examsControllerCreateTimetableEntry(createExamTimetableEntryDto);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerCreateTimetableEntry: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createExamTimetableEntryDto** | [**CreateExamTimetableEntryDto**](CreateExamTimetableEntryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerFindAllSessions**
> examsControllerFindAllSessions(academicYearId)

List exam sessions

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String academicYearId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by academic year

try {
    api.examsControllerFindAllSessions(academicYearId);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerFindAllSessions: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **academicYearId** | **String**| Filter by academic year | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerFindOneSession**
> examsControllerFindOneSession(id)

Get exam session by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.examsControllerFindOneSession(id);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerFindOneSession: $e\n');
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

# **examsControllerGeneratePdfReport**
> examsControllerGeneratePdfReport(generatePdfReportDto)

Generate a PDF exam report

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final GeneratePdfReportDto generatePdfReportDto = ; // GeneratePdfReportDto | 

try {
    api.examsControllerGeneratePdfReport(generatePdfReportDto);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGeneratePdfReport: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **generatePdfReportDto** | [**GeneratePdfReportDto**](GeneratePdfReportDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerGenerateSeating**
> examsControllerGenerateSeating(generateSeatingDto)

Auto-generate seating arrangement for an exam

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final GenerateSeatingDto generateSeatingDto = ; // GenerateSeatingDto | 

try {
    api.examsControllerGenerateSeating(generateSeatingDto);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGenerateSeating: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **generateSeatingDto** | [**GenerateSeatingDto**](GenerateSeatingDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerGetClassSections**
> examsControllerGetClassSections()

Get class sections for completeness check

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();

try {
    api.examsControllerGetClassSections();
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetClassSections: $e\n');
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

# **examsControllerGetClasses**
> examsControllerGetClasses()

Get available classes for completeness check

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();

try {
    api.examsControllerGetClasses();
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetClasses: $e\n');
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

# **examsControllerGetExamReportStats**
> examsControllerGetExamReportStats(termId, classId, subjectId)

Get exam report statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String termId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Term ID
final String classId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Class ID filter
final String subjectId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Subject ID filter

try {
    api.examsControllerGetExamReportStats(termId, classId, subjectId);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetExamReportStats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **termId** | **String**| Term ID | 
 **classId** | **String**| Class ID filter | [optional] 
 **subjectId** | **String**| Subject ID filter | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerGetGradeCompleteness**
> examsControllerGetGradeCompleteness(termId)

Get grade completeness data for a term

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String termId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Term ID

try {
    api.examsControllerGetGradeCompleteness(termId);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetGradeCompleteness: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **termId** | **String**| Term ID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerGetInvigilatorAssignments**
> examsControllerGetInvigilatorAssignments(id)

Get invigilator assignments for a timetable entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.examsControllerGetInvigilatorAssignments(id);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetInvigilatorAssignments: $e\n');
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

# **examsControllerGetMissingGrades**
> examsControllerGetMissingGrades(assessmentId, subjectId, classSectionId)

Get list of missing grades for an assessment/subject/class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String assessmentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Assessment ID
final String subjectId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Subject ID
final String classSectionId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Class section ID

try {
    api.examsControllerGetMissingGrades(assessmentId, subjectId, classSectionId);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetMissingGrades: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assessmentId** | **String**| Assessment ID | 
 **subjectId** | **String**| Subject ID | 
 **classSectionId** | **String**| Class section ID | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerGetSeating**
> examsControllerGetSeating(id)

Get seating arrangement for a timetable entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.examsControllerGetSeating(id);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetSeating: $e\n');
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

# **examsControllerGetStaffSchedule**
> examsControllerGetStaffSchedule(staffId, examSessionId)

Get invigilation schedule for a staff member

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String staffId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String examSessionId = examSessionId_example; // String | 

try {
    api.examsControllerGetStaffSchedule(staffId, examSessionId);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetStaffSchedule: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **staffId** | **String**|  | 
 **examSessionId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerGetStatistics**
> examsControllerGetStatistics(id)

Get statistics for an exam session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.examsControllerGetStatistics(id);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetStatistics: $e\n');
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

# **examsControllerGetStudentSeating**
> examsControllerGetStudentSeating(studentId, examSessionId)

Get seating assignment for a specific student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String examSessionId = examSessionId_example; // String | 

try {
    api.examsControllerGetStudentSeating(studentId, examSessionId);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetStudentSeating: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **examSessionId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **examsControllerGetSubjects**
> examsControllerGetSubjects()

Get available subjects for completeness check

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();

try {
    api.examsControllerGetSubjects();
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetSubjects: $e\n');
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

# **examsControllerGetTerms**
> examsControllerGetTerms()

Get available terms for completeness check

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();

try {
    api.examsControllerGetTerms();
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetTerms: $e\n');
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

# **examsControllerGetTimetable**
> examsControllerGetTimetable(id)

Get exam timetable for a session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.examsControllerGetTimetable(id);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerGetTimetable: $e\n');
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

# **examsControllerUpdateSession**
> examsControllerUpdateSession(id, updateExamSessionDto)

Update an exam session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getExamsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateExamSessionDto updateExamSessionDto = ; // UpdateExamSessionDto | 

try {
    api.examsControllerUpdateSession(id, updateExamSessionDto);
} on DioException catch (e) {
    print('Exception when calling ExamsApi->examsControllerUpdateSession: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateExamSessionDto** | [**UpdateExamSessionDto**](UpdateExamSessionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

