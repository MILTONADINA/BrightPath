# brightpath_api.api.DisciplinaryApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**disciplinaryControllerCompleteAction**](DisciplinaryApi.md#disciplinarycontrollercompleteaction) | **POST** /api/v1/disciplinary/actions/{id}/complete | Mark a discipline action as complete
[**disciplinaryControllerCompleteSanction**](DisciplinaryApi.md#disciplinarycontrollercompletesanction) | **POST** /api/v1/disciplinary/sanctions/{id}/complete | Complete a sanction
[**disciplinaryControllerCreateAction**](DisciplinaryApi.md#disciplinarycontrollercreateaction) | **POST** /api/v1/disciplinary/actions | Create a discipline action
[**disciplinaryControllerCreateCounselingSession**](DisciplinaryApi.md#disciplinarycontrollercreatecounselingsession) | **POST** /api/v1/disciplinary/counseling | Create a counseling session
[**disciplinaryControllerCreateIncident**](DisciplinaryApi.md#disciplinarycontrollercreateincident) | **POST** /api/v1/disciplinary/incidents | Create a behavior incident
[**disciplinaryControllerCreateSanction**](DisciplinaryApi.md#disciplinarycontrollercreatesanction) | **POST** /api/v1/disciplinary/sanctions | Create a sanction
[**disciplinaryControllerDeleteIncident**](DisciplinaryApi.md#disciplinarycontrollerdeleteincident) | **DELETE** /api/v1/disciplinary/incidents/{id} | Delete an incident
[**disciplinaryControllerFindAllIncidents**](DisciplinaryApi.md#disciplinarycontrollerfindallincidents) | **GET** /api/v1/disciplinary/incidents | List all incidents
[**disciplinaryControllerFindCounselingSessions**](DisciplinaryApi.md#disciplinarycontrollerfindcounselingsessions) | **GET** /api/v1/disciplinary/counseling | List counseling sessions
[**disciplinaryControllerFindHearings**](DisciplinaryApi.md#disciplinarycontrollerfindhearings) | **GET** /api/v1/disciplinary/hearings | List disciplinary hearings
[**disciplinaryControllerFindIncident**](DisciplinaryApi.md#disciplinarycontrollerfindincident) | **GET** /api/v1/disciplinary/incidents/{id} | Get incident by ID
[**disciplinaryControllerFindSanctions**](DisciplinaryApi.md#disciplinarycontrollerfindsanctions) | **GET** /api/v1/disciplinary/sanctions | List sanctions
[**disciplinaryControllerGetStats**](DisciplinaryApi.md#disciplinarycontrollergetstats) | **GET** /api/v1/disciplinary/stats | Get disciplinary statistics
[**disciplinaryControllerGetStudentBehaviorSummary**](DisciplinaryApi.md#disciplinarycontrollergetstudentbehaviorsummary) | **GET** /api/v1/disciplinary/students/{studentId}/summary | Get student behavior summary
[**disciplinaryControllerRecordHearingOutcome**](DisciplinaryApi.md#disciplinarycontrollerrecordhearingoutcome) | **POST** /api/v1/disciplinary/hearings/{id}/outcome | Record hearing outcome
[**disciplinaryControllerScheduleHearing**](DisciplinaryApi.md#disciplinarycontrollerschedulehearing) | **POST** /api/v1/disciplinary/hearings | Schedule a disciplinary hearing
[**disciplinaryControllerUpdateAction**](DisciplinaryApi.md#disciplinarycontrollerupdateaction) | **PATCH** /api/v1/disciplinary/actions/{id} | Update a discipline action
[**disciplinaryControllerUpdateCounselingSession**](DisciplinaryApi.md#disciplinarycontrollerupdatecounselingsession) | **PATCH** /api/v1/disciplinary/counseling/{id} | Update a counseling session
[**disciplinaryControllerUpdateHearing**](DisciplinaryApi.md#disciplinarycontrollerupdatehearing) | **PATCH** /api/v1/disciplinary/hearings/{id} | Update a hearing
[**disciplinaryControllerUpdateIncident**](DisciplinaryApi.md#disciplinarycontrollerupdateincident) | **PATCH** /api/v1/disciplinary/incidents/{id} | Update an incident
[**disciplinaryControllerUpdateSanction**](DisciplinaryApi.md#disciplinarycontrollerupdatesanction) | **PATCH** /api/v1/disciplinary/sanctions/{id} | Update a sanction


# **disciplinaryControllerCompleteAction**
> disciplinaryControllerCompleteAction(id, completeActionDto)

Mark a discipline action as complete

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CompleteActionDto completeActionDto = ; // CompleteActionDto | 

try {
    api.disciplinaryControllerCompleteAction(id, completeActionDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerCompleteAction: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **completeActionDto** | [**CompleteActionDto**](CompleteActionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerCompleteSanction**
> disciplinaryControllerCompleteSanction(id, completeSanctionDto)

Complete a sanction

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CompleteSanctionDto completeSanctionDto = ; // CompleteSanctionDto | 

try {
    api.disciplinaryControllerCompleteSanction(id, completeSanctionDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerCompleteSanction: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **completeSanctionDto** | [**CompleteSanctionDto**](CompleteSanctionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerCreateAction**
> disciplinaryControllerCreateAction(createActionDto)

Create a discipline action

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final CreateActionDto createActionDto = ; // CreateActionDto | 

try {
    api.disciplinaryControllerCreateAction(createActionDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerCreateAction: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createActionDto** | [**CreateActionDto**](CreateActionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerCreateCounselingSession**
> disciplinaryControllerCreateCounselingSession(createCounselingSessionDto)

Create a counseling session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final CreateCounselingSessionDto createCounselingSessionDto = ; // CreateCounselingSessionDto | 

try {
    api.disciplinaryControllerCreateCounselingSession(createCounselingSessionDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerCreateCounselingSession: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createCounselingSessionDto** | [**CreateCounselingSessionDto**](CreateCounselingSessionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerCreateIncident**
> disciplinaryControllerCreateIncident(createIncidentDto)

Create a behavior incident

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final CreateIncidentDto createIncidentDto = ; // CreateIncidentDto | 

try {
    api.disciplinaryControllerCreateIncident(createIncidentDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerCreateIncident: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createIncidentDto** | [**CreateIncidentDto**](CreateIncidentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerCreateSanction**
> disciplinaryControllerCreateSanction(createSanctionDto)

Create a sanction

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final CreateSanctionDto createSanctionDto = ; // CreateSanctionDto | 

try {
    api.disciplinaryControllerCreateSanction(createSanctionDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerCreateSanction: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createSanctionDto** | [**CreateSanctionDto**](CreateSanctionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerDeleteIncident**
> disciplinaryControllerDeleteIncident(id)

Delete an incident

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.disciplinaryControllerDeleteIncident(id);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerDeleteIncident: $e\n');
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

# **disciplinaryControllerFindAllIncidents**
> disciplinaryControllerFindAllIncidents(studentId, severity, status, incidentType, fromDate, toDate)

List all incidents

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String studentId = studentId_example; // String | 
final String severity = severity_example; // String | 
final String status = status_example; // String | 
final String incidentType = incidentType_example; // String | 
final String fromDate = fromDate_example; // String | 
final String toDate = toDate_example; // String | 

try {
    api.disciplinaryControllerFindAllIncidents(studentId, severity, status, incidentType, fromDate, toDate);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerFindAllIncidents: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **severity** | **String**|  | 
 **status** | **String**|  | 
 **incidentType** | **String**|  | 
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

# **disciplinaryControllerFindCounselingSessions**
> disciplinaryControllerFindCounselingSessions(studentId, counselorId, type, fromDate, toDate)

List counseling sessions

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String studentId = studentId_example; // String | 
final String counselorId = counselorId_example; // String | 
final String type = type_example; // String | 
final String fromDate = fromDate_example; // String | 
final String toDate = toDate_example; // String | 

try {
    api.disciplinaryControllerFindCounselingSessions(studentId, counselorId, type, fromDate, toDate);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerFindCounselingSessions: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **counselorId** | **String**|  | 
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

# **disciplinaryControllerFindHearings**
> disciplinaryControllerFindHearings(incidentId, studentId, status, upcoming)

List disciplinary hearings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String incidentId = incidentId_example; // String | 
final String studentId = studentId_example; // String | 
final String status = status_example; // String | 
final String upcoming = upcoming_example; // String | 

try {
    api.disciplinaryControllerFindHearings(incidentId, studentId, status, upcoming);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerFindHearings: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **incidentId** | **String**|  | 
 **studentId** | **String**|  | 
 **status** | **String**|  | 
 **upcoming** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerFindIncident**
> disciplinaryControllerFindIncident(id)

Get incident by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.disciplinaryControllerFindIncident(id);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerFindIncident: $e\n');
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

# **disciplinaryControllerFindSanctions**
> disciplinaryControllerFindSanctions(studentId, incidentId, type, status, active)

List sanctions

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String studentId = studentId_example; // String | 
final String incidentId = incidentId_example; // String | 
final String type = type_example; // String | 
final String status = status_example; // String | 
final String active = active_example; // String | 

try {
    api.disciplinaryControllerFindSanctions(studentId, incidentId, type, status, active);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerFindSanctions: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **incidentId** | **String**|  | 
 **type** | **String**|  | 
 **status** | **String**|  | 
 **active** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerGetStats**
> disciplinaryControllerGetStats(fromDate, toDate)

Get disciplinary statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String fromDate = fromDate_example; // String | 
final String toDate = toDate_example; // String | 

try {
    api.disciplinaryControllerGetStats(fromDate, toDate);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerGetStats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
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

# **disciplinaryControllerGetStudentBehaviorSummary**
> disciplinaryControllerGetStudentBehaviorSummary(studentId)

Get student behavior summary

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.disciplinaryControllerGetStudentBehaviorSummary(studentId);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerGetStudentBehaviorSummary: $e\n');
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

# **disciplinaryControllerRecordHearingOutcome**
> disciplinaryControllerRecordHearingOutcome(id, recordHearingOutcomeDto)

Record hearing outcome

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final RecordHearingOutcomeDto recordHearingOutcomeDto = ; // RecordHearingOutcomeDto | 

try {
    api.disciplinaryControllerRecordHearingOutcome(id, recordHearingOutcomeDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerRecordHearingOutcome: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **recordHearingOutcomeDto** | [**RecordHearingOutcomeDto**](RecordHearingOutcomeDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerScheduleHearing**
> disciplinaryControllerScheduleHearing(createHearingDto)

Schedule a disciplinary hearing

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final CreateHearingDto createHearingDto = ; // CreateHearingDto | 

try {
    api.disciplinaryControllerScheduleHearing(createHearingDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerScheduleHearing: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createHearingDto** | [**CreateHearingDto**](CreateHearingDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerUpdateAction**
> disciplinaryControllerUpdateAction(id, updateActionDto)

Update a discipline action

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateActionDto updateActionDto = ; // UpdateActionDto | 

try {
    api.disciplinaryControllerUpdateAction(id, updateActionDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerUpdateAction: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateActionDto** | [**UpdateActionDto**](UpdateActionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerUpdateCounselingSession**
> disciplinaryControllerUpdateCounselingSession(id, updateCounselingSessionDto)

Update a counseling session

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateCounselingSessionDto updateCounselingSessionDto = ; // UpdateCounselingSessionDto | 

try {
    api.disciplinaryControllerUpdateCounselingSession(id, updateCounselingSessionDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerUpdateCounselingSession: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateCounselingSessionDto** | [**UpdateCounselingSessionDto**](UpdateCounselingSessionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerUpdateHearing**
> disciplinaryControllerUpdateHearing(id, updateHearingDto)

Update a hearing

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateHearingDto updateHearingDto = ; // UpdateHearingDto | 

try {
    api.disciplinaryControllerUpdateHearing(id, updateHearingDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerUpdateHearing: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateHearingDto** | [**UpdateHearingDto**](UpdateHearingDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerUpdateIncident**
> disciplinaryControllerUpdateIncident(id, updateIncidentDto)

Update an incident

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateIncidentDto updateIncidentDto = ; // UpdateIncidentDto | 

try {
    api.disciplinaryControllerUpdateIncident(id, updateIncidentDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerUpdateIncident: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateIncidentDto** | [**UpdateIncidentDto**](UpdateIncidentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **disciplinaryControllerUpdateSanction**
> disciplinaryControllerUpdateSanction(id, updateSanctionDto)

Update a sanction

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getDisciplinaryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateSanctionDto updateSanctionDto = ; // UpdateSanctionDto | 

try {
    api.disciplinaryControllerUpdateSanction(id, updateSanctionDto);
} on DioException catch (e) {
    print('Exception when calling DisciplinaryApi->disciplinaryControllerUpdateSanction: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateSanctionDto** | [**UpdateSanctionDto**](UpdateSanctionDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

