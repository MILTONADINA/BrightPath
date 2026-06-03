# brightpath_api.api.GuardiansApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**guardiansControllerCreate**](GuardiansApi.md#guardianscontrollercreate) | **POST** /api/v1/guardians | Create a new guardian
[**guardiansControllerFindAll**](GuardiansApi.md#guardianscontrollerfindall) | **GET** /api/v1/guardians | List all guardians for an organization
[**guardiansControllerFindByPhone**](GuardiansApi.md#guardianscontrollerfindbyphone) | **GET** /api/v1/guardians/phone/{phone} | Find a guardian by phone number
[**guardiansControllerFindByStudent**](GuardiansApi.md#guardianscontrollerfindbystudent) | **GET** /api/v1/guardians/student/{studentId} | Get guardians for a specific student
[**guardiansControllerFindOne**](GuardiansApi.md#guardianscontrollerfindone) | **GET** /api/v1/guardians/{id} | Get a guardian by ID
[**guardiansControllerLinkToStudent**](GuardiansApi.md#guardianscontrollerlinktostudent) | **POST** /api/v1/guardians/link | Link a guardian to a student
[**guardiansControllerRemove**](GuardiansApi.md#guardianscontrollerremove) | **DELETE** /api/v1/guardians/{id} | Delete a guardian record
[**guardiansControllerUnlinkFromStudent**](GuardiansApi.md#guardianscontrollerunlinkfromstudent) | **DELETE** /api/v1/guardians/link/{studentId}/{guardianId} | Unlink a guardian from a student
[**guardiansControllerUpdate**](GuardiansApi.md#guardianscontrollerupdate) | **PATCH** /api/v1/guardians/{id} | Update a guardian record
[**guardiansControllerUpdateLink**](GuardiansApi.md#guardianscontrollerupdatelink) | **PATCH** /api/v1/guardians/link/{linkId} | Update a guardian-student link


# **guardiansControllerCreate**
> guardiansControllerCreate(createGuardianDto)

Create a new guardian

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final CreateGuardianDto createGuardianDto = ; // CreateGuardianDto | 

try {
    api.guardiansControllerCreate(createGuardianDto);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createGuardianDto** | [**CreateGuardianDto**](CreateGuardianDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **guardiansControllerFindAll**
> guardiansControllerFindAll(organizationId)

List all guardians for an organization

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final String organizationId = organizationId_example; // String | 

try {
    api.guardiansControllerFindAll(organizationId);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **organizationId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **guardiansControllerFindByPhone**
> guardiansControllerFindByPhone(phone)

Find a guardian by phone number

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final String phone = phone_example; // String | 

try {
    api.guardiansControllerFindByPhone(phone);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerFindByPhone: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **phone** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **guardiansControllerFindByStudent**
> guardiansControllerFindByStudent(studentId)

Get guardians for a specific student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final String studentId = studentId_example; // String | 

try {
    api.guardiansControllerFindByStudent(studentId);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerFindByStudent: $e\n');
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

# **guardiansControllerFindOne**
> guardiansControllerFindOne(id)

Get a guardian by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final String id = id_example; // String | 

try {
    api.guardiansControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerFindOne: $e\n');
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

# **guardiansControllerLinkToStudent**
> guardiansControllerLinkToStudent(linkGuardianToStudentDto)

Link a guardian to a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final LinkGuardianToStudentDto linkGuardianToStudentDto = ; // LinkGuardianToStudentDto | 

try {
    api.guardiansControllerLinkToStudent(linkGuardianToStudentDto);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerLinkToStudent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **linkGuardianToStudentDto** | [**LinkGuardianToStudentDto**](LinkGuardianToStudentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **guardiansControllerRemove**
> guardiansControllerRemove(id)

Delete a guardian record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final String id = id_example; // String | 

try {
    api.guardiansControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerRemove: $e\n');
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

# **guardiansControllerUnlinkFromStudent**
> guardiansControllerUnlinkFromStudent(studentId, guardianId)

Unlink a guardian from a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final String studentId = studentId_example; // String | 
final String guardianId = guardianId_example; // String | 

try {
    api.guardiansControllerUnlinkFromStudent(studentId, guardianId);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerUnlinkFromStudent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **guardianId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **guardiansControllerUpdate**
> guardiansControllerUpdate(id, updateGuardianDto)

Update a guardian record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final String id = id_example; // String | 
final UpdateGuardianDto updateGuardianDto = ; // UpdateGuardianDto | 

try {
    api.guardiansControllerUpdate(id, updateGuardianDto);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerUpdate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateGuardianDto** | [**UpdateGuardianDto**](UpdateGuardianDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **guardiansControllerUpdateLink**
> guardiansControllerUpdateLink(linkId)

Update a guardian-student link

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getGuardiansApi();
final String linkId = linkId_example; // String | 

try {
    api.guardiansControllerUpdateLink(linkId);
} on DioException catch (e) {
    print('Exception when calling GuardiansApi->guardiansControllerUpdateLink: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **linkId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

