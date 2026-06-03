# brightpath_api.api.UniversityApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**universityControllerCreateDepartment**](UniversityApi.md#universitycontrollercreatedepartment) | **POST** /api/v1/university/departments | Create a new department
[**universityControllerCreateFaculty**](UniversityApi.md#universitycontrollercreatefaculty) | **POST** /api/v1/university/faculties | Create a new faculty
[**universityControllerDeleteDepartment**](UniversityApi.md#universitycontrollerdeletedepartment) | **DELETE** /api/v1/university/departments/{id} | Delete a department
[**universityControllerDeleteFaculty**](UniversityApi.md#universitycontrollerdeletefaculty) | **DELETE** /api/v1/university/faculties/{id} | Delete a faculty
[**universityControllerGetDVCFaculties**](UniversityApi.md#universitycontrollergetdvcfaculties) | **GET** /api/v1/university/dvc/faculties | Get faculties for DVC dashboard
[**universityControllerGetDVCStats**](UniversityApi.md#universitycontrollergetdvcstats) | **GET** /api/v1/university/dvc/stats | Get DVC dashboard statistics
[**universityControllerGetDeanCourseSections**](UniversityApi.md#universitycontrollergetdeancoursesections) | **GET** /api/v1/university/dean/sections | Get course sections under the dean
[**universityControllerGetDeanDepartments**](UniversityApi.md#universitycontrollergetdeandepartments) | **GET** /api/v1/university/dean/departments | Get departments under the dean
[**universityControllerGetDeanStats**](UniversityApi.md#universitycontrollergetdeanstats) | **GET** /api/v1/university/dean/stats | Get Dean dashboard statistics
[**universityControllerGetDepartmentById**](UniversityApi.md#universitycontrollergetdepartmentbyid) | **GET** /api/v1/university/departments/{id} | Get a department by ID
[**universityControllerGetDepartments**](UniversityApi.md#universitycontrollergetdepartments) | **GET** /api/v1/university/departments | List all departments
[**universityControllerGetDeptChairStats**](UniversityApi.md#universitycontrollergetdeptchairstats) | **GET** /api/v1/university/chair/stats | Get department chair dashboard statistics
[**universityControllerGetDeptCourses**](UniversityApi.md#universitycontrollergetdeptcourses) | **GET** /api/v1/university/chair/courses | Get department courses
[**universityControllerGetDeptStaff**](UniversityApi.md#universitycontrollergetdeptstaff) | **GET** /api/v1/university/chair/staff | Get department staff
[**universityControllerGetFaculties**](UniversityApi.md#universitycontrollergetfaculties) | **GET** /api/v1/university/faculties | List all faculties
[**universityControllerGetFacultiesSimple**](UniversityApi.md#universitycontrollergetfacultiessimple) | **GET** /api/v1/university/faculties-simple | Get simplified faculty list
[**universityControllerGetFacultyById**](UniversityApi.md#universitycontrollergetfacultybyid) | **GET** /api/v1/university/faculties/{id} | Get a faculty by ID
[**universityControllerGetLecturerCourses**](UniversityApi.md#universitycontrollergetlecturercourses) | **GET** /api/v1/university/lecturer/courses | Get courses assigned to the lecturer
[**universityControllerGetLecturerStats**](UniversityApi.md#universitycontrollergetlecturerstats) | **GET** /api/v1/university/lecturer/stats | Get lecturer dashboard statistics
[**universityControllerGetPotentialDeans**](UniversityApi.md#universitycontrollergetpotentialdeans) | **GET** /api/v1/university/potential-deans | Get potential dean candidates
[**universityControllerGetRecentStudents**](UniversityApi.md#universitycontrollergetrecentstudents) | **GET** /api/v1/university/registrar/students | Get recently enrolled students
[**universityControllerGetRegistrarStats**](UniversityApi.md#universitycontrollergetregistrarstats) | **GET** /api/v1/university/registrar/stats | Get registrar dashboard statistics
[**universityControllerGetResearchProjects**](UniversityApi.md#universitycontrollergetresearchprojects) | **GET** /api/v1/university/research | Get research projects
[**universityControllerGetThesisSubmissions**](UniversityApi.md#universitycontrollergetthesissubmissions) | **GET** /api/v1/university/dvc/thesis | Get thesis submissions
[**universityControllerGetTranscriptRequests**](UniversityApi.md#universitycontrollergettranscriptrequests) | **GET** /api/v1/university/registrar/transcripts | Get transcript requests
[**universityControllerGetVCAnnouncements**](UniversityApi.md#universitycontrollergetvcannouncements) | **GET** /api/v1/university/vc/announcements | Get VC announcements
[**universityControllerGetVCStats**](UniversityApi.md#universitycontrollergetvcstats) | **GET** /api/v1/university/vc/stats | Get Vice Chancellor dashboard statistics
[**universityControllerUpdateDepartment**](UniversityApi.md#universitycontrollerupdatedepartment) | **PATCH** /api/v1/university/departments/{id} | Update a department
[**universityControllerUpdateFaculty**](UniversityApi.md#universitycontrollerupdatefaculty) | **PATCH** /api/v1/university/faculties/{id} | Update a faculty


# **universityControllerCreateDepartment**
> universityControllerCreateDepartment()

Create a new department

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerCreateDepartment();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerCreateDepartment: $e\n');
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

# **universityControllerCreateFaculty**
> universityControllerCreateFaculty(createFacultyDto)

Create a new faculty

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();
final CreateFacultyDto createFacultyDto = ; // CreateFacultyDto | 

try {
    api.universityControllerCreateFaculty(createFacultyDto);
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerCreateFaculty: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createFacultyDto** | [**CreateFacultyDto**](CreateFacultyDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **universityControllerDeleteDepartment**
> universityControllerDeleteDepartment(id)

Delete a department

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();
final String id = id_example; // String | 

try {
    api.universityControllerDeleteDepartment(id);
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerDeleteDepartment: $e\n');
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

# **universityControllerDeleteFaculty**
> universityControllerDeleteFaculty(id)

Delete a faculty

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();
final String id = id_example; // String | 

try {
    api.universityControllerDeleteFaculty(id);
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerDeleteFaculty: $e\n');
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

# **universityControllerGetDVCFaculties**
> universityControllerGetDVCFaculties()

Get faculties for DVC dashboard

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDVCFaculties();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDVCFaculties: $e\n');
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

# **universityControllerGetDVCStats**
> universityControllerGetDVCStats()

Get DVC dashboard statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDVCStats();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDVCStats: $e\n');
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

# **universityControllerGetDeanCourseSections**
> universityControllerGetDeanCourseSections()

Get course sections under the dean

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDeanCourseSections();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDeanCourseSections: $e\n');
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

# **universityControllerGetDeanDepartments**
> universityControllerGetDeanDepartments()

Get departments under the dean

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDeanDepartments();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDeanDepartments: $e\n');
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

# **universityControllerGetDeanStats**
> universityControllerGetDeanStats()

Get Dean dashboard statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDeanStats();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDeanStats: $e\n');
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

# **universityControllerGetDepartmentById**
> universityControllerGetDepartmentById(id)

Get a department by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();
final String id = id_example; // String | 

try {
    api.universityControllerGetDepartmentById(id);
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDepartmentById: $e\n');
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

# **universityControllerGetDepartments**
> universityControllerGetDepartments()

List all departments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDepartments();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDepartments: $e\n');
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

# **universityControllerGetDeptChairStats**
> universityControllerGetDeptChairStats()

Get department chair dashboard statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDeptChairStats();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDeptChairStats: $e\n');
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

# **universityControllerGetDeptCourses**
> universityControllerGetDeptCourses()

Get department courses

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDeptCourses();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDeptCourses: $e\n');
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

# **universityControllerGetDeptStaff**
> universityControllerGetDeptStaff()

Get department staff

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetDeptStaff();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetDeptStaff: $e\n');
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

# **universityControllerGetFaculties**
> universityControllerGetFaculties()

List all faculties

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetFaculties();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetFaculties: $e\n');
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

# **universityControllerGetFacultiesSimple**
> universityControllerGetFacultiesSimple()

Get simplified faculty list

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetFacultiesSimple();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetFacultiesSimple: $e\n');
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

# **universityControllerGetFacultyById**
> universityControllerGetFacultyById(id)

Get a faculty by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();
final String id = id_example; // String | 

try {
    api.universityControllerGetFacultyById(id);
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetFacultyById: $e\n');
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

# **universityControllerGetLecturerCourses**
> universityControllerGetLecturerCourses()

Get courses assigned to the lecturer

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetLecturerCourses();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetLecturerCourses: $e\n');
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

# **universityControllerGetLecturerStats**
> universityControllerGetLecturerStats()

Get lecturer dashboard statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetLecturerStats();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetLecturerStats: $e\n');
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

# **universityControllerGetPotentialDeans**
> universityControllerGetPotentialDeans()

Get potential dean candidates

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetPotentialDeans();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetPotentialDeans: $e\n');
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

# **universityControllerGetRecentStudents**
> universityControllerGetRecentStudents()

Get recently enrolled students

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetRecentStudents();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetRecentStudents: $e\n');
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

# **universityControllerGetRegistrarStats**
> universityControllerGetRegistrarStats()

Get registrar dashboard statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetRegistrarStats();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetRegistrarStats: $e\n');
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

# **universityControllerGetResearchProjects**
> universityControllerGetResearchProjects()

Get research projects

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetResearchProjects();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetResearchProjects: $e\n');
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

# **universityControllerGetThesisSubmissions**
> universityControllerGetThesisSubmissions()

Get thesis submissions

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetThesisSubmissions();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetThesisSubmissions: $e\n');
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

# **universityControllerGetTranscriptRequests**
> universityControllerGetTranscriptRequests()

Get transcript requests

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetTranscriptRequests();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetTranscriptRequests: $e\n');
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

# **universityControllerGetVCAnnouncements**
> universityControllerGetVCAnnouncements()

Get VC announcements

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetVCAnnouncements();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetVCAnnouncements: $e\n');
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

# **universityControllerGetVCStats**
> universityControllerGetVCStats()

Get Vice Chancellor dashboard statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();

try {
    api.universityControllerGetVCStats();
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerGetVCStats: $e\n');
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

# **universityControllerUpdateDepartment**
> universityControllerUpdateDepartment(id)

Update a department

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();
final String id = id_example; // String | 

try {
    api.universityControllerUpdateDepartment(id);
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerUpdateDepartment: $e\n');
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

# **universityControllerUpdateFaculty**
> universityControllerUpdateFaculty(id, updateFacultyDto)

Update a faculty

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getUniversityApi();
final String id = id_example; // String | 
final UpdateFacultyDto updateFacultyDto = ; // UpdateFacultyDto | 

try {
    api.universityControllerUpdateFaculty(id, updateFacultyDto);
} on DioException catch (e) {
    print('Exception when calling UniversityApi->universityControllerUpdateFaculty: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateFacultyDto** | [**UpdateFacultyDto**](UpdateFacultyDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

