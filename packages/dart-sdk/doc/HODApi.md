# brightpath_api.api.HODApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**hodControllerCountDepartmentStaff**](HODApi.md#hodcontrollercountdepartmentstaff) | **GET** /api/v1/hod/department/{id}/staff/count | Count department staff members
[**hodControllerCreateAnnouncement**](HODApi.md#hodcontrollercreateannouncement) | **POST** /api/v1/hod/announcements | Create a department announcement
[**hodControllerCreateDelegation**](HODApi.md#hodcontrollercreatedelegation) | **POST** /api/v1/hod/department/{id}/delegations | Create a delegation
[**hodControllerFindActiveDelegations**](HODApi.md#hodcontrollerfindactivedelegations) | **GET** /api/v1/hod/department/{id}/delegations/active | List active delegations
[**hodControllerFindAnnouncements**](HODApi.md#hodcontrollerfindannouncements) | **GET** /api/v1/hod/announcements | List department announcements
[**hodControllerFindDelegations**](HODApi.md#hodcontrollerfinddelegations) | **GET** /api/v1/hod/department/{id}/delegations | List all delegations
[**hodControllerFindDepartment**](HODApi.md#hodcontrollerfinddepartment) | **GET** /api/v1/hod/department/{id} | Get department by ID
[**hodControllerFindDepartmentStaff**](HODApi.md#hodcontrollerfinddepartmentstaff) | **GET** /api/v1/hod/department/{id}/staff | List department staff members
[**hodControllerFindDepartmentSubjects**](HODApi.md#hodcontrollerfinddepartmentsubjects) | **GET** /api/v1/hod/department/{id}/subjects | List department subjects
[**hodControllerFindMyDepartment**](HODApi.md#hodcontrollerfindmydepartment) | **GET** /api/v1/hod/department | Find current HOD department
[**hodControllerFindPendingGrades**](HODApi.md#hodcontrollerfindpendinggrades) | **GET** /api/v1/hod/department/{id}/grades/pending | Find pending grades for department
[**hodControllerGetStats**](HODApi.md#hodcontrollergetstats) | **GET** /api/v1/hod/department/{id}/stats | Get department statistics
[**hodControllerRevokeDelegation**](HODApi.md#hodcontrollerrevokedelegation) | **PATCH** /api/v1/hod/delegations/{id}/revoke | Revoke a delegation
[**hodControllerVerifyGrades**](HODApi.md#hodcontrollerverifygrades) | **POST** /api/v1/hod/grades/verify | Verify grades


# **hodControllerCountDepartmentStaff**
> hodControllerCountDepartmentStaff(id)

Count department staff members

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerCountDepartmentStaff(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerCountDepartmentStaff: $e\n');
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

# **hodControllerCreateAnnouncement**
> hodControllerCreateAnnouncement()

Create a department announcement

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();

try {
    api.hodControllerCreateAnnouncement();
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerCreateAnnouncement: $e\n');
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

# **hodControllerCreateDelegation**
> hodControllerCreateDelegation(id)

Create a delegation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerCreateDelegation(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerCreateDelegation: $e\n');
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

# **hodControllerFindActiveDelegations**
> hodControllerFindActiveDelegations(id)

List active delegations

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerFindActiveDelegations(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerFindActiveDelegations: $e\n');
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

# **hodControllerFindAnnouncements**
> hodControllerFindAnnouncements()

List department announcements

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();

try {
    api.hodControllerFindAnnouncements();
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerFindAnnouncements: $e\n');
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

# **hodControllerFindDelegations**
> hodControllerFindDelegations(id)

List all delegations

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerFindDelegations(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerFindDelegations: $e\n');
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

# **hodControllerFindDepartment**
> hodControllerFindDepartment(id)

Get department by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerFindDepartment(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerFindDepartment: $e\n');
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

# **hodControllerFindDepartmentStaff**
> hodControllerFindDepartmentStaff(id)

List department staff members

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerFindDepartmentStaff(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerFindDepartmentStaff: $e\n');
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

# **hodControllerFindDepartmentSubjects**
> hodControllerFindDepartmentSubjects(id)

List department subjects

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerFindDepartmentSubjects(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerFindDepartmentSubjects: $e\n');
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

# **hodControllerFindMyDepartment**
> hodControllerFindMyDepartment()

Find current HOD department

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();

try {
    api.hodControllerFindMyDepartment();
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerFindMyDepartment: $e\n');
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

# **hodControllerFindPendingGrades**
> hodControllerFindPendingGrades(id)

Find pending grades for department

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerFindPendingGrades(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerFindPendingGrades: $e\n');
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

# **hodControllerGetStats**
> hodControllerGetStats(id)

Get department statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerGetStats(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerGetStats: $e\n');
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

# **hodControllerRevokeDelegation**
> hodControllerRevokeDelegation(id)

Revoke a delegation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();
final String id = id_example; // String | 

try {
    api.hodControllerRevokeDelegation(id);
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerRevokeDelegation: $e\n');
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

# **hodControllerVerifyGrades**
> hodControllerVerifyGrades()

Verify grades

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getHODApi();

try {
    api.hodControllerVerifyGrades();
} on DioException catch (e) {
    print('Exception when calling HODApi->hodControllerVerifyGrades: $e\n');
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

