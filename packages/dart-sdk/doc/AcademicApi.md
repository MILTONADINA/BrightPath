# brightpath_api.api.AcademicApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**academicControllerCreateCourse**](AcademicApi.md#academiccontrollercreatecourse) | **POST** /api/v1/academic/courses | Create a new course
[**academicControllerCreateGradeLevel**](AcademicApi.md#academiccontrollercreategradelevel) | **POST** /api/v1/academic/grade-levels | Create a new grade level
[**academicControllerCreateProgram**](AcademicApi.md#academiccontrollercreateprogram) | **POST** /api/v1/academic/programs | Create a new program
[**academicControllerCreateTerm**](AcademicApi.md#academiccontrollercreateterm) | **POST** /api/v1/academic/terms | Create a new term
[**academicControllerCreateYear**](AcademicApi.md#academiccontrollercreateyear) | **POST** /api/v1/academic/years | Create a new academic year
[**academicControllerFindAllCourses**](AcademicApi.md#academiccontrollerfindallcourses) | **GET** /api/v1/academic/courses | List all courses for the current tenant
[**academicControllerFindAllGradeLevels**](AcademicApi.md#academiccontrollerfindallgradelevels) | **GET** /api/v1/academic/grade-levels | List all grade levels for the current tenant
[**academicControllerFindAllPrograms**](AcademicApi.md#academiccontrollerfindallprograms) | **GET** /api/v1/academic/programs | List all programs for the current tenant
[**academicControllerFindAllTerms**](AcademicApi.md#academiccontrollerfindallterms) | **GET** /api/v1/academic/terms | List all terms, optionally filtered by academic year
[**academicControllerFindAllYears**](AcademicApi.md#academiccontrollerfindallyears) | **GET** /api/v1/academic/years | List all academic years for the current tenant
[**academicControllerFindOneCourse**](AcademicApi.md#academiccontrollerfindonecourse) | **GET** /api/v1/academic/courses/{id} | Get a single course by ID
[**academicControllerFindOneGradeLevel**](AcademicApi.md#academiccontrollerfindonegradelevel) | **GET** /api/v1/academic/grade-levels/{id} | Get a single grade level by ID
[**academicControllerFindOneProgram**](AcademicApi.md#academiccontrollerfindoneprogram) | **GET** /api/v1/academic/programs/{id} | Get a single program by ID
[**academicControllerFindOneTerm**](AcademicApi.md#academiccontrollerfindoneterm) | **GET** /api/v1/academic/terms/{id} | Get a single term by ID
[**academicControllerFindOneYear**](AcademicApi.md#academiccontrollerfindoneyear) | **GET** /api/v1/academic/years/{id} | Get a single academic year by ID
[**academicControllerRemoveCourse**](AcademicApi.md#academiccontrollerremovecourse) | **DELETE** /api/v1/academic/courses/{id} | Delete a course
[**academicControllerRemoveGradeLevel**](AcademicApi.md#academiccontrollerremovegradelevel) | **DELETE** /api/v1/academic/grade-levels/{id} | Delete a grade level
[**academicControllerRemoveProgram**](AcademicApi.md#academiccontrollerremoveprogram) | **DELETE** /api/v1/academic/programs/{id} | Delete a program
[**academicControllerRemoveTerm**](AcademicApi.md#academiccontrollerremoveterm) | **DELETE** /api/v1/academic/terms/{id} | Delete a term
[**academicControllerRemoveYear**](AcademicApi.md#academiccontrollerremoveyear) | **DELETE** /api/v1/academic/years/{id} | Delete an academic year
[**academicControllerUpdateCourse**](AcademicApi.md#academiccontrollerupdatecourse) | **PATCH** /api/v1/academic/courses/{id} | Update a course
[**academicControllerUpdateGradeLevel**](AcademicApi.md#academiccontrollerupdategradelevel) | **PATCH** /api/v1/academic/grade-levels/{id} | Update a grade level
[**academicControllerUpdateProgram**](AcademicApi.md#academiccontrollerupdateprogram) | **PATCH** /api/v1/academic/programs/{id} | Update a program
[**academicControllerUpdateTerm**](AcademicApi.md#academiccontrollerupdateterm) | **PATCH** /api/v1/academic/terms/{id} | Update a term
[**academicControllerUpdateYear**](AcademicApi.md#academiccontrollerupdateyear) | **PATCH** /api/v1/academic/years/{id} | Update an academic year


# **academicControllerCreateCourse**
> academicControllerCreateCourse(createCourseDto)

Create a new course

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final CreateCourseDto createCourseDto = ; // CreateCourseDto | 

try {
    api.academicControllerCreateCourse(createCourseDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerCreateCourse: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createCourseDto** | [**CreateCourseDto**](CreateCourseDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerCreateGradeLevel**
> academicControllerCreateGradeLevel(createGradeLevelDto)

Create a new grade level

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final CreateGradeLevelDto createGradeLevelDto = ; // CreateGradeLevelDto | 

try {
    api.academicControllerCreateGradeLevel(createGradeLevelDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerCreateGradeLevel: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createGradeLevelDto** | [**CreateGradeLevelDto**](CreateGradeLevelDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerCreateProgram**
> academicControllerCreateProgram(createProgramDto)

Create a new program

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final CreateProgramDto createProgramDto = ; // CreateProgramDto | 

try {
    api.academicControllerCreateProgram(createProgramDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerCreateProgram: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createProgramDto** | [**CreateProgramDto**](CreateProgramDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerCreateTerm**
> academicControllerCreateTerm(createTermDto)

Create a new term

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final CreateTermDto createTermDto = ; // CreateTermDto | 

try {
    api.academicControllerCreateTerm(createTermDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerCreateTerm: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createTermDto** | [**CreateTermDto**](CreateTermDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerCreateYear**
> academicControllerCreateYear(createAcademicYearDto)

Create a new academic year

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final CreateAcademicYearDto createAcademicYearDto = ; // CreateAcademicYearDto | 

try {
    api.academicControllerCreateYear(createAcademicYearDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerCreateYear: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAcademicYearDto** | [**CreateAcademicYearDto**](CreateAcademicYearDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerFindAllCourses**
> academicControllerFindAllCourses()

List all courses for the current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();

try {
    api.academicControllerFindAllCourses();
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindAllCourses: $e\n');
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

# **academicControllerFindAllGradeLevels**
> academicControllerFindAllGradeLevels()

List all grade levels for the current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();

try {
    api.academicControllerFindAllGradeLevels();
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindAllGradeLevels: $e\n');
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

# **academicControllerFindAllPrograms**
> academicControllerFindAllPrograms()

List all programs for the current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();

try {
    api.academicControllerFindAllPrograms();
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindAllPrograms: $e\n');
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

# **academicControllerFindAllTerms**
> academicControllerFindAllTerms(academicYearId)

List all terms, optionally filtered by academic year

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String academicYearId = academicYearId_example; // String | Filter by academic year ID

try {
    api.academicControllerFindAllTerms(academicYearId);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindAllTerms: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **academicYearId** | **String**| Filter by academic year ID | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerFindAllYears**
> academicControllerFindAllYears()

List all academic years for the current tenant

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();

try {
    api.academicControllerFindAllYears();
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindAllYears: $e\n');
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

# **academicControllerFindOneCourse**
> academicControllerFindOneCourse(id)

Get a single course by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerFindOneCourse(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindOneCourse: $e\n');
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

# **academicControllerFindOneGradeLevel**
> academicControllerFindOneGradeLevel(id)

Get a single grade level by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerFindOneGradeLevel(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindOneGradeLevel: $e\n');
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

# **academicControllerFindOneProgram**
> academicControllerFindOneProgram(id)

Get a single program by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerFindOneProgram(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindOneProgram: $e\n');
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

# **academicControllerFindOneTerm**
> academicControllerFindOneTerm(id)

Get a single term by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerFindOneTerm(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindOneTerm: $e\n');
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

# **academicControllerFindOneYear**
> academicControllerFindOneYear(id)

Get a single academic year by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerFindOneYear(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerFindOneYear: $e\n');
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

# **academicControllerRemoveCourse**
> academicControllerRemoveCourse(id)

Delete a course

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerRemoveCourse(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerRemoveCourse: $e\n');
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

# **academicControllerRemoveGradeLevel**
> academicControllerRemoveGradeLevel(id)

Delete a grade level

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerRemoveGradeLevel(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerRemoveGradeLevel: $e\n');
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

# **academicControllerRemoveProgram**
> academicControllerRemoveProgram(id)

Delete a program

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerRemoveProgram(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerRemoveProgram: $e\n');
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

# **academicControllerRemoveTerm**
> academicControllerRemoveTerm(id)

Delete a term

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerRemoveTerm(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerRemoveTerm: $e\n');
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

# **academicControllerRemoveYear**
> academicControllerRemoveYear(id)

Delete an academic year

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.academicControllerRemoveYear(id);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerRemoveYear: $e\n');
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

# **academicControllerUpdateCourse**
> academicControllerUpdateCourse(id, updateCourseDto)

Update a course

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateCourseDto updateCourseDto = ; // UpdateCourseDto | 

try {
    api.academicControllerUpdateCourse(id, updateCourseDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerUpdateCourse: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateCourseDto** | [**UpdateCourseDto**](UpdateCourseDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerUpdateGradeLevel**
> academicControllerUpdateGradeLevel(id, updateGradeLevelDto)

Update a grade level

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateGradeLevelDto updateGradeLevelDto = ; // UpdateGradeLevelDto | 

try {
    api.academicControllerUpdateGradeLevel(id, updateGradeLevelDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerUpdateGradeLevel: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateGradeLevelDto** | [**UpdateGradeLevelDto**](UpdateGradeLevelDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerUpdateProgram**
> academicControllerUpdateProgram(id, updateProgramDto)

Update a program

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateProgramDto updateProgramDto = ; // UpdateProgramDto | 

try {
    api.academicControllerUpdateProgram(id, updateProgramDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerUpdateProgram: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateProgramDto** | [**UpdateProgramDto**](UpdateProgramDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerUpdateTerm**
> academicControllerUpdateTerm(id, updateTermDto)

Update a term

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateTermDto updateTermDto = ; // UpdateTermDto | 

try {
    api.academicControllerUpdateTerm(id, updateTermDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerUpdateTerm: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateTermDto** | [**UpdateTermDto**](UpdateTermDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **academicControllerUpdateYear**
> academicControllerUpdateYear(id, updateAcademicYearDto)

Update an academic year

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAcademicApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateAcademicYearDto updateAcademicYearDto = ; // UpdateAcademicYearDto | 

try {
    api.academicControllerUpdateYear(id, updateAcademicYearDto);
} on DioException catch (e) {
    print('Exception when calling AcademicApi->academicControllerUpdateYear: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateAcademicYearDto** | [**UpdateAcademicYearDto**](UpdateAcademicYearDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

