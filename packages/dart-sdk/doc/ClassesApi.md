# brightpath_api.api.ClassesApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**classesControllerCreate**](ClassesApi.md#classescontrollercreate) | **POST** /api/v1/classes | Create a new class
[**classesControllerCreateGradeLevel**](ClassesApi.md#classescontrollercreategradelevel) | **POST** /api/v1/classes/grade-levels | Create a new grade level
[**classesControllerFindAll**](ClassesApi.md#classescontrollerfindall) | **GET** /api/v1/classes | List all classes with optional filters
[**classesControllerFindAllGradeLevels**](ClassesApi.md#classescontrollerfindallgradelevels) | **GET** /api/v1/classes/grade-levels | List all grade levels
[**classesControllerFindOne**](ClassesApi.md#classescontrollerfindone) | **GET** /api/v1/classes/{id} | Get a single class by ID
[**classesControllerGetStudentCount**](ClassesApi.md#classescontrollergetstudentcount) | **GET** /api/v1/classes/{id}/student-count | Get student count for a class
[**classesControllerGetTimetable**](ClassesApi.md#classescontrollergettimetable) | **GET** /api/v1/classes/{id}/timetable | Get timetable for a class
[**classesControllerRemove**](ClassesApi.md#classescontrollerremove) | **DELETE** /api/v1/classes/{id} | Delete a class
[**classesControllerRemoveGradeLevel**](ClassesApi.md#classescontrollerremovegradelevel) | **DELETE** /api/v1/classes/grade-levels/{id} | Delete a grade level
[**classesControllerUpdate**](ClassesApi.md#classescontrollerupdate) | **PATCH** /api/v1/classes/{id} | Update a class
[**classesControllerUpdateGradeLevel**](ClassesApi.md#classescontrollerupdategradelevel) | **PATCH** /api/v1/classes/grade-levels/{id} | Update a grade level


# **classesControllerCreate**
> classesControllerCreate(createClassDto)

Create a new class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final CreateClassDto createClassDto = ; // CreateClassDto | 

try {
    api.classesControllerCreate(createClassDto);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createClassDto** | [**CreateClassDto**](CreateClassDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **classesControllerCreateGradeLevel**
> classesControllerCreateGradeLevel()

Create a new grade level

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();

try {
    api.classesControllerCreateGradeLevel();
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerCreateGradeLevel: $e\n');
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

# **classesControllerFindAll**
> classesControllerFindAll(academicYearId, classTeacherId)

List all classes with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final String academicYearId = academicYearId_example; // String | 
final String classTeacherId = classTeacherId_example; // String | 

try {
    api.classesControllerFindAll(academicYearId, classTeacherId);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **academicYearId** | **String**|  | 
 **classTeacherId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **classesControllerFindAllGradeLevels**
> classesControllerFindAllGradeLevels()

List all grade levels

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();

try {
    api.classesControllerFindAllGradeLevels();
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerFindAllGradeLevels: $e\n');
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

# **classesControllerFindOne**
> classesControllerFindOne(id)

Get a single class by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final String id = id_example; // String | 

try {
    api.classesControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerFindOne: $e\n');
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

# **classesControllerGetStudentCount**
> classesControllerGetStudentCount(id)

Get student count for a class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final String id = id_example; // String | 

try {
    api.classesControllerGetStudentCount(id);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerGetStudentCount: $e\n');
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

# **classesControllerGetTimetable**
> classesControllerGetTimetable(id)

Get timetable for a class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final String id = id_example; // String | 

try {
    api.classesControllerGetTimetable(id);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerGetTimetable: $e\n');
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

# **classesControllerRemove**
> classesControllerRemove(id)

Delete a class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final String id = id_example; // String | 

try {
    api.classesControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerRemove: $e\n');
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

# **classesControllerRemoveGradeLevel**
> classesControllerRemoveGradeLevel(id)

Delete a grade level

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final String id = id_example; // String | 

try {
    api.classesControllerRemoveGradeLevel(id);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerRemoveGradeLevel: $e\n');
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

# **classesControllerUpdate**
> classesControllerUpdate(id)

Update a class

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final String id = id_example; // String | 

try {
    api.classesControllerUpdate(id);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerUpdate: $e\n');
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

# **classesControllerUpdateGradeLevel**
> classesControllerUpdateGradeLevel(id)

Update a grade level

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getClassesApi();
final String id = id_example; // String | 

try {
    api.classesControllerUpdateGradeLevel(id);
} on DioException catch (e) {
    print('Exception when calling ClassesApi->classesControllerUpdateGradeLevel: $e\n');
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

