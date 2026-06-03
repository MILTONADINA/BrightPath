# brightpath_api.api.TeacherApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**teacherControllerCreateAssessment**](TeacherApi.md#teachercontrollercreateassessment) | **POST** /api/v1/teacher/assessments | 
[**teacherControllerCreateHomework**](TeacherApi.md#teachercontrollercreatehomework) | **POST** /api/v1/teacher/homework | 
[**teacherControllerDeleteAssessment**](TeacherApi.md#teachercontrollerdeleteassessment) | **DELETE** /api/v1/teacher/assessments/{assessmentId} | 
[**teacherControllerGetAllParents**](TeacherApi.md#teachercontrollergetallparents) | **GET** /api/v1/teacher/parents | 
[**teacherControllerGetAnalyticsClasses**](TeacherApi.md#teachercontrollergetanalyticsclasses) | **GET** /api/v1/teacher/analytics/classes | 
[**teacherControllerGetAnalyticsPerformance**](TeacherApi.md#teachercontrollergetanalyticsperformance) | **GET** /api/v1/teacher/analytics/performance | 
[**teacherControllerGetAssessmentDetail**](TeacherApi.md#teachercontrollergetassessmentdetail) | **GET** /api/v1/teacher/assessments/{assessmentId} | 
[**teacherControllerGetAssessmentRoster**](TeacherApi.md#teachercontrollergetassessmentroster) | **GET** /api/v1/teacher/assessments/{assessmentId}/roster | 
[**teacherControllerGetAssessments**](TeacherApi.md#teachercontrollergetassessments) | **GET** /api/v1/teacher/assessments | 
[**teacherControllerGetAssignmentStats**](TeacherApi.md#teachercontrollergetassignmentstats) | **GET** /api/v1/teacher/analytics/assignment-stats | 
[**teacherControllerGetCATs**](TeacherApi.md#teachercontrollergetcats) | **GET** /api/v1/teacher/cats | 
[**teacherControllerGetClassEnrollments**](TeacherApi.md#teachercontrollergetclassenrollments) | **GET** /api/v1/teacher/classes/{classId}/enrollments | 
[**teacherControllerGetClassGrades**](TeacherApi.md#teachercontrollergetclassgrades) | **GET** /api/v1/teacher/classes/{classId}/subjects/{subjectId}/grades | 
[**teacherControllerGetClassParents**](TeacherApi.md#teachercontrollergetclassparents) | **GET** /api/v1/teacher/classes/{classId}/parents | 
[**teacherControllerGetClassRoster**](TeacherApi.md#teachercontrollergetclassroster) | **GET** /api/v1/teacher/classes/{classId}/roster | 
[**teacherControllerGetClassStudentCount**](TeacherApi.md#teachercontrollergetclassstudentcount) | **GET** /api/v1/teacher/classes/{classId}/count | 
[**teacherControllerGetClassesAndSubjects**](TeacherApi.md#teachercontrollergetclassesandsubjects) | **GET** /api/v1/teacher/classes-subjects | 
[**teacherControllerGetCourses**](TeacherApi.md#teachercontrollergetcourses) | **GET** /api/v1/teacher/courses | 
[**teacherControllerGetCurrentTerm**](TeacherApi.md#teachercontrollergetcurrentterm) | **GET** /api/v1/teacher/term | 
[**teacherControllerGetGradeStatus**](TeacherApi.md#teachercontrollergetgradestatus) | **GET** /api/v1/teacher/grade-status | 
[**teacherControllerGetHomework**](TeacherApi.md#teachercontrollergethomework) | **GET** /api/v1/teacher/homework | 
[**teacherControllerGetLMSStats**](TeacherApi.md#teachercontrollergetlmsstats) | **GET** /api/v1/teacher/lms/stats | 
[**teacherControllerGetMyClasses**](TeacherApi.md#teachercontrollergetmyclasses) | **GET** /api/v1/teacher/my-classes | 
[**teacherControllerGetParentsByIds**](TeacherApi.md#teachercontrollergetparentsbyids) | **POST** /api/v1/teacher/parents/by-ids | 
[**teacherControllerGetRecentAssignments**](TeacherApi.md#teachercontrollergetrecentassignments) | **GET** /api/v1/teacher/assignments/recent | 
[**teacherControllerGetRecentSubmissions**](TeacherApi.md#teachercontrollergetrecentsubmissions) | **GET** /api/v1/teacher/submissions/recent | 
[**teacherControllerGetStaffRecord**](TeacherApi.md#teachercontrollergetstaffrecord) | **GET** /api/v1/teacher/profile | 
[**teacherControllerGetSubjects**](TeacherApi.md#teachercontrollergetsubjects) | **GET** /api/v1/teacher/subjects | 
[**teacherControllerGetTeacherAssignments**](TeacherApi.md#teachercontrollergetteacherassignments) | **GET** /api/v1/teacher/assignments | 
[**teacherControllerGetTeacherClasses**](TeacherApi.md#teachercontrollergetteacherclasses) | **GET** /api/v1/teacher/classes | 
[**teacherControllerGetTeacherMaterials**](TeacherApi.md#teachercontrollergetteachermaterials) | **GET** /api/v1/teacher/materials | 
[**teacherControllerGetTeacherStats**](TeacherApi.md#teachercontrollergetteacherstats) | **GET** /api/v1/teacher/stats | 
[**teacherControllerGetTeacherStudents**](TeacherApi.md#teachercontrollergetteacherstudents) | **GET** /api/v1/teacher/students | 
[**teacherControllerGetTermAssessments**](TeacherApi.md#teachercontrollergettermassessments) | **GET** /api/v1/teacher/term-assessments | 
[**teacherControllerGetTimetable**](TeacherApi.md#teachercontrollergettimetable) | **GET** /api/v1/teacher/timetable | 
[**teacherControllerSaveGrades**](TeacherApi.md#teachercontrollersavegrades) | **POST** /api/v1/teacher/assessments/{assessmentId}/grades | 


# **teacherControllerCreateAssessment**
> teacherControllerCreateAssessment()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerCreateAssessment();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerCreateAssessment: $e\n');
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

# **teacherControllerCreateHomework**
> teacherControllerCreateHomework()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerCreateHomework();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerCreateHomework: $e\n');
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

# **teacherControllerDeleteAssessment**
> teacherControllerDeleteAssessment(assessmentId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String assessmentId = assessmentId_example; // String | 

try {
    api.teacherControllerDeleteAssessment(assessmentId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerDeleteAssessment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assessmentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetAllParents**
> teacherControllerGetAllParents()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetAllParents();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetAllParents: $e\n');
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

# **teacherControllerGetAnalyticsClasses**
> teacherControllerGetAnalyticsClasses()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetAnalyticsClasses();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetAnalyticsClasses: $e\n');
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

# **teacherControllerGetAnalyticsPerformance**
> teacherControllerGetAnalyticsPerformance()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetAnalyticsPerformance();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetAnalyticsPerformance: $e\n');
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

# **teacherControllerGetAssessmentDetail**
> teacherControllerGetAssessmentDetail(assessmentId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String assessmentId = assessmentId_example; // String | 

try {
    api.teacherControllerGetAssessmentDetail(assessmentId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetAssessmentDetail: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assessmentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetAssessmentRoster**
> teacherControllerGetAssessmentRoster(assessmentId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String assessmentId = assessmentId_example; // String | 

try {
    api.teacherControllerGetAssessmentRoster(assessmentId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetAssessmentRoster: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assessmentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetAssessments**
> teacherControllerGetAssessments()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetAssessments();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetAssessments: $e\n');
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

# **teacherControllerGetAssignmentStats**
> teacherControllerGetAssignmentStats()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetAssignmentStats();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetAssignmentStats: $e\n');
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

# **teacherControllerGetCATs**
> teacherControllerGetCATs(classId, termId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String classId = classId_example; // String | 
final String termId = termId_example; // String | 

try {
    api.teacherControllerGetCATs(classId, termId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetCATs: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 
 **termId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetClassEnrollments**
> teacherControllerGetClassEnrollments(classId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String classId = classId_example; // String | 

try {
    api.teacherControllerGetClassEnrollments(classId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetClassEnrollments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetClassGrades**
> teacherControllerGetClassGrades(classId, subjectId, termId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String classId = classId_example; // String | 
final String subjectId = subjectId_example; // String | 
final String termId = termId_example; // String | 

try {
    api.teacherControllerGetClassGrades(classId, subjectId, termId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetClassGrades: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 
 **subjectId** | **String**|  | 
 **termId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetClassParents**
> teacherControllerGetClassParents(classId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String classId = classId_example; // String | 

try {
    api.teacherControllerGetClassParents(classId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetClassParents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetClassRoster**
> teacherControllerGetClassRoster(classId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String classId = classId_example; // String | 

try {
    api.teacherControllerGetClassRoster(classId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetClassRoster: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetClassStudentCount**
> teacherControllerGetClassStudentCount(classId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String classId = classId_example; // String | 

try {
    api.teacherControllerGetClassStudentCount(classId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetClassStudentCount: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetClassesAndSubjects**
> teacherControllerGetClassesAndSubjects()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetClassesAndSubjects();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetClassesAndSubjects: $e\n');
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

# **teacherControllerGetCourses**
> teacherControllerGetCourses()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetCourses();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetCourses: $e\n');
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

# **teacherControllerGetCurrentTerm**
> teacherControllerGetCurrentTerm()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetCurrentTerm();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetCurrentTerm: $e\n');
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

# **teacherControllerGetGradeStatus**
> teacherControllerGetGradeStatus(classId, subjectId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String classId = classId_example; // String | 
final String subjectId = subjectId_example; // String | 

try {
    api.teacherControllerGetGradeStatus(classId, subjectId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetGradeStatus: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 
 **subjectId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetHomework**
> teacherControllerGetHomework(classId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String classId = classId_example; // String | 

try {
    api.teacherControllerGetHomework(classId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetHomework: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **classId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetLMSStats**
> teacherControllerGetLMSStats()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetLMSStats();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetLMSStats: $e\n');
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

# **teacherControllerGetMyClasses**
> teacherControllerGetMyClasses()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetMyClasses();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetMyClasses: $e\n');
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

# **teacherControllerGetParentsByIds**
> teacherControllerGetParentsByIds()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetParentsByIds();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetParentsByIds: $e\n');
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

# **teacherControllerGetRecentAssignments**
> teacherControllerGetRecentAssignments(limit)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final num limit = 8.14; // num | 

try {
    api.teacherControllerGetRecentAssignments(limit);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetRecentAssignments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetRecentSubmissions**
> teacherControllerGetRecentSubmissions(limit)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final num limit = 8.14; // num | 

try {
    api.teacherControllerGetRecentSubmissions(limit);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetRecentSubmissions: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **limit** | **num**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerGetStaffRecord**
> teacherControllerGetStaffRecord()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetStaffRecord();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetStaffRecord: $e\n');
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

# **teacherControllerGetSubjects**
> teacherControllerGetSubjects()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetSubjects();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetSubjects: $e\n');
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

# **teacherControllerGetTeacherAssignments**
> teacherControllerGetTeacherAssignments()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetTeacherAssignments();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetTeacherAssignments: $e\n');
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

# **teacherControllerGetTeacherClasses**
> teacherControllerGetTeacherClasses()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetTeacherClasses();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetTeacherClasses: $e\n');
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

# **teacherControllerGetTeacherMaterials**
> teacherControllerGetTeacherMaterials()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetTeacherMaterials();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetTeacherMaterials: $e\n');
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

# **teacherControllerGetTeacherStats**
> teacherControllerGetTeacherStats()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetTeacherStats();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetTeacherStats: $e\n');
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

# **teacherControllerGetTeacherStudents**
> teacherControllerGetTeacherStudents()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetTeacherStudents();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetTeacherStudents: $e\n');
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

# **teacherControllerGetTermAssessments**
> teacherControllerGetTermAssessments()



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();

try {
    api.teacherControllerGetTermAssessments();
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetTermAssessments: $e\n');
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

# **teacherControllerGetTimetable**
> teacherControllerGetTimetable(date)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String date = date_example; // String | 

try {
    api.teacherControllerGetTimetable(date);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerGetTimetable: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **date** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **teacherControllerSaveGrades**
> teacherControllerSaveGrades(assessmentId)



### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTeacherApi();
final String assessmentId = assessmentId_example; // String | 

try {
    api.teacherControllerSaveGrades(assessmentId);
} on DioException catch (e) {
    print('Exception when calling TeacherApi->teacherControllerSaveGrades: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assessmentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

