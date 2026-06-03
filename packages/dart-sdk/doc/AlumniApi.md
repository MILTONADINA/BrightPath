# brightpath_api.api.AlumniApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**alumniControllerAddContribution**](AlumniApi.md#alumnicontrolleraddcontribution) | **POST** /api/v1/alumni/{alumniId}/contributions | Add a contribution from alumni
[**alumniControllerAddEmployment**](AlumniApi.md#alumnicontrolleraddemployment) | **POST** /api/v1/alumni/{alumniId}/employment | Add employment record for alumni
[**alumniControllerCancelRegistration**](AlumniApi.md#alumnicontrollercancelregistration) | **POST** /api/v1/alumni/registrations/{id}/cancel | Cancel event registration
[**alumniControllerConvertToAlumni**](AlumniApi.md#alumnicontrollerconverttoalumni) | **POST** /api/v1/alumni/convert/{studentId} | Convert a student to alumni
[**alumniControllerCreateAlumni**](AlumniApi.md#alumnicontrollercreatealumni) | **POST** /api/v1/alumni | Create an alumni record
[**alumniControllerCreateEvent**](AlumniApi.md#alumnicontrollercreateevent) | **POST** /api/v1/alumni/events | Create an alumni event
[**alumniControllerDeleteAlumni**](AlumniApi.md#alumnicontrollerdeletealumni) | **DELETE** /api/v1/alumni/{id} | Delete an alumni record
[**alumniControllerDeleteEmployment**](AlumniApi.md#alumnicontrollerdeleteemployment) | **DELETE** /api/v1/alumni/employment/{id} | Delete an employment record
[**alumniControllerDeleteEvent**](AlumniApi.md#alumnicontrollerdeleteevent) | **DELETE** /api/v1/alumni/events/{id} | Delete an event
[**alumniControllerFindAllAlumni**](AlumniApi.md#alumnicontrollerfindallalumni) | **GET** /api/v1/alumni | List all alumni
[**alumniControllerFindAllEvents**](AlumniApi.md#alumnicontrollerfindallevents) | **GET** /api/v1/alumni/events | List alumni events
[**alumniControllerFindAlumni**](AlumniApi.md#alumnicontrollerfindalumni) | **GET** /api/v1/alumni/{id} | Get alumni by ID
[**alumniControllerFindContributions**](AlumniApi.md#alumnicontrollerfindcontributions) | **GET** /api/v1/alumni/contributions/all | List all contributions
[**alumniControllerFindEvent**](AlumniApi.md#alumnicontrollerfindevent) | **GET** /api/v1/alumni/events/{id} | Get event by ID
[**alumniControllerGetStats**](AlumniApi.md#alumnicontrollergetstats) | **GET** /api/v1/alumni/stats/overview | Get alumni statistics
[**alumniControllerMarkAttendance**](AlumniApi.md#alumnicontrollermarkattendance) | **POST** /api/v1/alumni/registrations/{id}/attend | Mark attendance for event registration
[**alumniControllerRegisterForEvent**](AlumniApi.md#alumnicontrollerregisterforevent) | **POST** /api/v1/alumni/events/{eventId}/register | Register alumni for event
[**alumniControllerUpdateAlumni**](AlumniApi.md#alumnicontrollerupdatealumni) | **PATCH** /api/v1/alumni/{id} | Update an alumni record
[**alumniControllerUpdateEmployment**](AlumniApi.md#alumnicontrollerupdateemployment) | **PATCH** /api/v1/alumni/employment/{id} | Update an employment record
[**alumniControllerUpdateEvent**](AlumniApi.md#alumnicontrollerupdateevent) | **PATCH** /api/v1/alumni/events/{id} | Update an event


# **alumniControllerAddContribution**
> alumniControllerAddContribution(alumniId, createContributionDto)

Add a contribution from alumni

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String alumniId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CreateContributionDto createContributionDto = ; // CreateContributionDto | 

try {
    api.alumniControllerAddContribution(alumniId, createContributionDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerAddContribution: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **alumniId** | **String**|  | 
 **createContributionDto** | [**CreateContributionDto**](CreateContributionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerAddEmployment**
> alumniControllerAddEmployment(alumniId, createEmploymentDto)

Add employment record for alumni

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String alumniId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CreateEmploymentDto createEmploymentDto = ; // CreateEmploymentDto | 

try {
    api.alumniControllerAddEmployment(alumniId, createEmploymentDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerAddEmployment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **alumniId** | **String**|  | 
 **createEmploymentDto** | [**CreateEmploymentDto**](CreateEmploymentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerCancelRegistration**
> alumniControllerCancelRegistration(id)

Cancel event registration

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.alumniControllerCancelRegistration(id);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerCancelRegistration: $e\n');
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

# **alumniControllerConvertToAlumni**
> alumniControllerConvertToAlumni(studentId, convertToAlumniDto)

Convert a student to alumni

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final ConvertToAlumniDto convertToAlumniDto = ; // ConvertToAlumniDto | 

try {
    api.alumniControllerConvertToAlumni(studentId, convertToAlumniDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerConvertToAlumni: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **convertToAlumniDto** | [**ConvertToAlumniDto**](ConvertToAlumniDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerCreateAlumni**
> alumniControllerCreateAlumni(createAlumniDto)

Create an alumni record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final CreateAlumniDto createAlumniDto = ; // CreateAlumniDto | 

try {
    api.alumniControllerCreateAlumni(createAlumniDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerCreateAlumni: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAlumniDto** | [**CreateAlumniDto**](CreateAlumniDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerCreateEvent**
> alumniControllerCreateEvent(createEventDto)

Create an alumni event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final CreateEventDto createEventDto = ; // CreateEventDto | 

try {
    api.alumniControllerCreateEvent(createEventDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerCreateEvent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createEventDto** | [**CreateEventDto**](CreateEventDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerDeleteAlumni**
> alumniControllerDeleteAlumni(id)

Delete an alumni record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.alumniControllerDeleteAlumni(id);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerDeleteAlumni: $e\n');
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

# **alumniControllerDeleteEmployment**
> alumniControllerDeleteEmployment(id)

Delete an employment record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.alumniControllerDeleteEmployment(id);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerDeleteEmployment: $e\n');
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

# **alumniControllerDeleteEvent**
> alumniControllerDeleteEvent(id)

Delete an event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.alumniControllerDeleteEvent(id);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerDeleteEvent: $e\n');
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

# **alumniControllerFindAllAlumni**
> alumniControllerFindAllAlumni(graduationYear, search)

List all alumni

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String graduationYear = graduationYear_example; // String | 
final String search = search_example; // String | 

try {
    api.alumniControllerFindAllAlumni(graduationYear, search);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerFindAllAlumni: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **graduationYear** | **String**|  | 
 **search** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerFindAllEvents**
> alumniControllerFindAllEvents(upcoming)

List alumni events

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String upcoming = upcoming_example; // String | 

try {
    api.alumniControllerFindAllEvents(upcoming);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerFindAllEvents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **upcoming** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerFindAlumni**
> alumniControllerFindAlumni(id)

Get alumni by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.alumniControllerFindAlumni(id);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerFindAlumni: $e\n');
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

# **alumniControllerFindContributions**
> alumniControllerFindContributions(alumniId, type, fromDate, toDate)

List all contributions

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String alumniId = alumniId_example; // String | 
final String type = type_example; // String | 
final String fromDate = fromDate_example; // String | 
final String toDate = toDate_example; // String | 

try {
    api.alumniControllerFindContributions(alumniId, type, fromDate, toDate);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerFindContributions: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **alumniId** | **String**|  | 
 **type** | **String**|  | 
 **fromDate** | **String**|  | 
 **toDate** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerFindEvent**
> alumniControllerFindEvent(id)

Get event by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.alumniControllerFindEvent(id);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerFindEvent: $e\n');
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

# **alumniControllerGetStats**
> alumniControllerGetStats()

Get alumni statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();

try {
    api.alumniControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerGetStats: $e\n');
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

# **alumniControllerMarkAttendance**
> alumniControllerMarkAttendance(id)

Mark attendance for event registration

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.alumniControllerMarkAttendance(id);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerMarkAttendance: $e\n');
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

# **alumniControllerRegisterForEvent**
> alumniControllerRegisterForEvent(eventId, registerForEventDto)

Register alumni for event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String eventId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final RegisterForEventDto registerForEventDto = ; // RegisterForEventDto | 

try {
    api.alumniControllerRegisterForEvent(eventId, registerForEventDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerRegisterForEvent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **eventId** | **String**|  | 
 **registerForEventDto** | [**RegisterForEventDto**](RegisterForEventDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerUpdateAlumni**
> alumniControllerUpdateAlumni(id, updateAlumniDto)

Update an alumni record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateAlumniDto updateAlumniDto = ; // UpdateAlumniDto | 

try {
    api.alumniControllerUpdateAlumni(id, updateAlumniDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerUpdateAlumni: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateAlumniDto** | [**UpdateAlumniDto**](UpdateAlumniDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerUpdateEmployment**
> alumniControllerUpdateEmployment(id, updateEmploymentDto)

Update an employment record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateEmploymentDto updateEmploymentDto = ; // UpdateEmploymentDto | 

try {
    api.alumniControllerUpdateEmployment(id, updateEmploymentDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerUpdateEmployment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateEmploymentDto** | [**UpdateEmploymentDto**](UpdateEmploymentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **alumniControllerUpdateEvent**
> alumniControllerUpdateEvent(id, updateEventDto)

Update an event

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAlumniApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateEventDto updateEventDto = ; // UpdateEventDto | 

try {
    api.alumniControllerUpdateEvent(id, updateEventDto);
} on DioException catch (e) {
    print('Exception when calling AlumniApi->alumniControllerUpdateEvent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateEventDto** | [**UpdateEventDto**](UpdateEventDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

