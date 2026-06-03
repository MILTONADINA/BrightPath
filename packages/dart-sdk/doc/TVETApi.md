# brightpath_api.api.TVETApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**tvetControllerAddLogbookEntry**](TVETApi.md#tvetcontrolleraddlogbookentry) | **POST** /api/v1/tvet/attachments/{attachmentId}/logbook | Add a logbook entry for an attachment
[**tvetControllerApproveAttachment**](TVETApi.md#tvetcontrollerapproveattachment) | **POST** /api/v1/tvet/attachments/{id}/approve | Approve an attachment placement
[**tvetControllerApproveLogbookEntry**](TVETApi.md#tvetcontrollerapprovelogbookentry) | **POST** /api/v1/tvet/logbook/{id}/approve | Approve a logbook entry
[**tvetControllerCompleteAttachment**](TVETApi.md#tvetcontrollercompleteattachment) | **POST** /api/v1/tvet/attachments/{id}/complete | Complete an attachment with evaluation score
[**tvetControllerCreateAssessment**](TVETApi.md#tvetcontrollercreateassessment) | **POST** /api/v1/tvet/assessments | Create a competency assessment
[**tvetControllerCreateAttachment**](TVETApi.md#tvetcontrollercreateattachment) | **POST** /api/v1/tvet/attachments | Create an industry attachment placement
[**tvetControllerCreateCompetencyUnit**](TVETApi.md#tvetcontrollercreatecompetencyunit) | **POST** /api/v1/tvet/competency-units | Create a competency unit
[**tvetControllerCreatePartner**](TVETApi.md#tvetcontrollercreatepartner) | **POST** /api/v1/tvet/partners | Register an industry partner
[**tvetControllerCreateTrade**](TVETApi.md#tvetcontrollercreatetrade) | **POST** /api/v1/tvet/trades | Create a trade department
[**tvetControllerDeleteAssessment**](TVETApi.md#tvetcontrollerdeleteassessment) | **DELETE** /api/v1/tvet/assessments/{id} | Delete a competency assessment
[**tvetControllerDeleteCompetencyUnit**](TVETApi.md#tvetcontrollerdeletecompetencyunit) | **DELETE** /api/v1/tvet/competency-units/{id} | Delete a competency unit
[**tvetControllerDeletePartner**](TVETApi.md#tvetcontrollerdeletepartner) | **DELETE** /api/v1/tvet/partners/{id} | Remove a partner
[**tvetControllerDeleteTrade**](TVETApi.md#tvetcontrollerdeletetrade) | **DELETE** /api/v1/tvet/trades/{id} | Delete a trade
[**tvetControllerFindAllCompetencyUnits**](TVETApi.md#tvetcontrollerfindallcompetencyunits) | **GET** /api/v1/tvet/competency-units | List competency units
[**tvetControllerFindAssessments**](TVETApi.md#tvetcontrollerfindassessments) | **GET** /api/v1/tvet/assessments | List competency assessments
[**tvetControllerFindAttachment**](TVETApi.md#tvetcontrollerfindattachment) | **GET** /api/v1/tvet/attachments/{id} | Get attachment by ID
[**tvetControllerFindAttachments**](TVETApi.md#tvetcontrollerfindattachments) | **GET** /api/v1/tvet/attachments | List industry attachments
[**tvetControllerFindCompetencyUnit**](TVETApi.md#tvetcontrollerfindcompetencyunit) | **GET** /api/v1/tvet/competency-units/{id} | Get competency unit by ID
[**tvetControllerFindLogbookEntries**](TVETApi.md#tvetcontrollerfindlogbookentries) | **GET** /api/v1/tvet/attachments/{attachmentId}/logbook | Get logbook entries for an attachment
[**tvetControllerGetHodStats**](TVETApi.md#tvetcontrollergethodstats) | **GET** /api/v1/tvet/stats/hod | Get HOD-level TVET stats
[**tvetControllerGetInstructorTraineeCount**](TVETApi.md#tvetcontrollergetinstructortraineecount) | **GET** /api/v1/tvet/instructor/trainee-count | Get trainee count for instructor
[**tvetControllerGetInstructorUnits**](TVETApi.md#tvetcontrollergetinstructorunits) | **GET** /api/v1/tvet/instructor/units | Get units assigned to the current instructor
[**tvetControllerGetLiaisonStats**](TVETApi.md#tvetcontrollergetliaisonstats) | **GET** /api/v1/tvet/stats/liaison | Get liaison officer stats
[**tvetControllerGetPartnerById**](TVETApi.md#tvetcontrollergetpartnerbyid) | **GET** /api/v1/tvet/partners/{id} | Get partner by ID
[**tvetControllerGetPartners**](TVETApi.md#tvetcontrollergetpartners) | **GET** /api/v1/tvet/partners | List industry partners
[**tvetControllerGetPassRates**](TVETApi.md#tvetcontrollergetpassrates) | **GET** /api/v1/tvet/stats/pass-rates | Get competency pass rates
[**tvetControllerGetPendingAssessmentsCount**](TVETApi.md#tvetcontrollergetpendingassessmentscount) | **GET** /api/v1/tvet/instructor/pending-assessments | Get pending assessment count for instructor
[**tvetControllerGetPendingLogbooksCount**](TVETApi.md#tvetcontrollergetpendinglogbookscount) | **GET** /api/v1/tvet/logbooks/pending-count | Get count of logbooks pending approval
[**tvetControllerGetPrincipalStats**](TVETApi.md#tvetcontrollergetprincipalstats) | **GET** /api/v1/tvet/stats/principal | Get principal-level TVET stats
[**tvetControllerGetStats**](TVETApi.md#tvetcontrollergetstats) | **GET** /api/v1/tvet/stats | Get TVET statistics overview
[**tvetControllerGetStudentProgress**](TVETApi.md#tvetcontrollergetstudentprogress) | **GET** /api/v1/tvet/students/{studentId}/progress | Get student competency progress for a program
[**tvetControllerGetTradeById**](TVETApi.md#tvetcontrollergettradebyid) | **GET** /api/v1/tvet/trades/{id} | Get trade by ID
[**tvetControllerGetTrades**](TVETApi.md#tvetcontrollergettrades) | **GET** /api/v1/tvet/trades | List trades
[**tvetControllerGetWorkshopStats**](TVETApi.md#tvetcontrollergetworkshopstats) | **GET** /api/v1/tvet/stats/workshop | Get workshop supervisor stats
[**tvetControllerGradeAttachment**](TVETApi.md#tvetcontrollergradeattachment) | **POST** /api/v1/tvet/attachments/{id}/grade | Grade an attachment with supervisor and assessor scores
[**tvetControllerStartAttachment**](TVETApi.md#tvetcontrollerstartattachment) | **POST** /api/v1/tvet/attachments/{id}/start | Mark an attachment as started
[**tvetControllerUpdateAssessment**](TVETApi.md#tvetcontrollerupdateassessment) | **PATCH** /api/v1/tvet/assessments/{id} | Update a competency assessment
[**tvetControllerUpdateAttachment**](TVETApi.md#tvetcontrollerupdateattachment) | **PATCH** /api/v1/tvet/attachments/{id} | Update an attachment
[**tvetControllerUpdateCompetencyUnit**](TVETApi.md#tvetcontrollerupdatecompetencyunit) | **PATCH** /api/v1/tvet/competency-units/{id} | Update a competency unit
[**tvetControllerUpdateLogbookEntry**](TVETApi.md#tvetcontrollerupdatelogbookentry) | **PATCH** /api/v1/tvet/logbook/{id} | Update a logbook entry
[**tvetControllerUpdatePartner**](TVETApi.md#tvetcontrollerupdatepartner) | **PATCH** /api/v1/tvet/partners/{id} | Update a partner
[**tvetControllerUpdateTrade**](TVETApi.md#tvetcontrollerupdatetrade) | **PATCH** /api/v1/tvet/trades/{id} | Update a trade


# **tvetControllerAddLogbookEntry**
> tvetControllerAddLogbookEntry(attachmentId, createLogbookEntryDto)

Add a logbook entry for an attachment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String attachmentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CreateLogbookEntryDto createLogbookEntryDto = ; // CreateLogbookEntryDto | 

try {
    api.tvetControllerAddLogbookEntry(attachmentId, createLogbookEntryDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerAddLogbookEntry: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **attachmentId** | **String**|  | 
 **createLogbookEntryDto** | [**CreateLogbookEntryDto**](CreateLogbookEntryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerApproveAttachment**
> tvetControllerApproveAttachment(id)

Approve an attachment placement

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerApproveAttachment(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerApproveAttachment: $e\n');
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

# **tvetControllerApproveLogbookEntry**
> tvetControllerApproveLogbookEntry(id)

Approve a logbook entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerApproveLogbookEntry(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerApproveLogbookEntry: $e\n');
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

# **tvetControllerCompleteAttachment**
> tvetControllerCompleteAttachment(id, completeAttachmentDto)

Complete an attachment with evaluation score

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CompleteAttachmentDto completeAttachmentDto = ; // CompleteAttachmentDto | 

try {
    api.tvetControllerCompleteAttachment(id, completeAttachmentDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerCompleteAttachment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **completeAttachmentDto** | [**CompleteAttachmentDto**](CompleteAttachmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerCreateAssessment**
> tvetControllerCreateAssessment(createCompetencyAssessmentDto)

Create a competency assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final CreateCompetencyAssessmentDto createCompetencyAssessmentDto = ; // CreateCompetencyAssessmentDto | 

try {
    api.tvetControllerCreateAssessment(createCompetencyAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerCreateAssessment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createCompetencyAssessmentDto** | [**CreateCompetencyAssessmentDto**](CreateCompetencyAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerCreateAttachment**
> tvetControllerCreateAttachment(createAttachmentDto)

Create an industry attachment placement

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final CreateAttachmentDto createAttachmentDto = ; // CreateAttachmentDto | 

try {
    api.tvetControllerCreateAttachment(createAttachmentDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerCreateAttachment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAttachmentDto** | [**CreateAttachmentDto**](CreateAttachmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerCreateCompetencyUnit**
> tvetControllerCreateCompetencyUnit(createCompetencyUnitDto)

Create a competency unit

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final CreateCompetencyUnitDto createCompetencyUnitDto = ; // CreateCompetencyUnitDto | 

try {
    api.tvetControllerCreateCompetencyUnit(createCompetencyUnitDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerCreateCompetencyUnit: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createCompetencyUnitDto** | [**CreateCompetencyUnitDto**](CreateCompetencyUnitDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerCreatePartner**
> tvetControllerCreatePartner(createPartnerDto)

Register an industry partner

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final CreatePartnerDto createPartnerDto = ; // CreatePartnerDto | 

try {
    api.tvetControllerCreatePartner(createPartnerDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerCreatePartner: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createPartnerDto** | [**CreatePartnerDto**](CreatePartnerDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerCreateTrade**
> tvetControllerCreateTrade(createTradeDto)

Create a trade department

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final CreateTradeDto createTradeDto = ; // CreateTradeDto | 

try {
    api.tvetControllerCreateTrade(createTradeDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerCreateTrade: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createTradeDto** | [**CreateTradeDto**](CreateTradeDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerDeleteAssessment**
> tvetControllerDeleteAssessment(id)

Delete a competency assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerDeleteAssessment(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerDeleteAssessment: $e\n');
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

# **tvetControllerDeleteCompetencyUnit**
> tvetControllerDeleteCompetencyUnit(id)

Delete a competency unit

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerDeleteCompetencyUnit(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerDeleteCompetencyUnit: $e\n');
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

# **tvetControllerDeletePartner**
> tvetControllerDeletePartner(id)

Remove a partner

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerDeletePartner(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerDeletePartner: $e\n');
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

# **tvetControllerDeleteTrade**
> tvetControllerDeleteTrade(id)

Delete a trade

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerDeleteTrade(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerDeleteTrade: $e\n');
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

# **tvetControllerFindAllCompetencyUnits**
> tvetControllerFindAllCompetencyUnits(programId, level, search)

List competency units

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String programId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by program
final String level = level_example; // String | Filter by level
final String search = search_example; // String | Search by name

try {
    api.tvetControllerFindAllCompetencyUnits(programId, level, search);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerFindAllCompetencyUnits: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **programId** | **String**| Filter by program | [optional] 
 **level** | **String**| Filter by level | [optional] 
 **search** | **String**| Search by name | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerFindAssessments**
> tvetControllerFindAssessments(studentId, unitId, assessorId, result, fromDate, toDate)

List competency assessments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String unitId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String assessorId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String result = result_example; // String | 
final String fromDate = fromDate_example; // String | 
final String toDate = toDate_example; // String | 

try {
    api.tvetControllerFindAssessments(studentId, unitId, assessorId, result, fromDate, toDate);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerFindAssessments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | [optional] 
 **unitId** | **String**|  | [optional] 
 **assessorId** | **String**|  | [optional] 
 **result** | **String**|  | [optional] 
 **fromDate** | **String**|  | [optional] 
 **toDate** | **String**|  | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerFindAttachment**
> tvetControllerFindAttachment(id)

Get attachment by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerFindAttachment(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerFindAttachment: $e\n');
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

# **tvetControllerFindAttachments**
> tvetControllerFindAttachments(studentId, status, supervisorId, upcoming, ongoing)

List industry attachments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String status = status_example; // String | 
final String supervisorId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String upcoming = upcoming_example; // String | 
final String ongoing = ongoing_example; // String | 

try {
    api.tvetControllerFindAttachments(studentId, status, supervisorId, upcoming, ongoing);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerFindAttachments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | [optional] 
 **status** | **String**|  | [optional] 
 **supervisorId** | **String**|  | [optional] 
 **upcoming** | **String**|  | [optional] 
 **ongoing** | **String**|  | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerFindCompetencyUnit**
> tvetControllerFindCompetencyUnit(id)

Get competency unit by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerFindCompetencyUnit(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerFindCompetencyUnit: $e\n');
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

# **tvetControllerFindLogbookEntries**
> tvetControllerFindLogbookEntries(attachmentId)

Get logbook entries for an attachment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String attachmentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerFindLogbookEntries(attachmentId);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerFindLogbookEntries: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **attachmentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerGetHodStats**
> tvetControllerGetHodStats()

Get HOD-level TVET stats

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetHodStats();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetHodStats: $e\n');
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

# **tvetControllerGetInstructorTraineeCount**
> tvetControllerGetInstructorTraineeCount()

Get trainee count for instructor

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetInstructorTraineeCount();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetInstructorTraineeCount: $e\n');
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

# **tvetControllerGetInstructorUnits**
> tvetControllerGetInstructorUnits()

Get units assigned to the current instructor

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetInstructorUnits();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetInstructorUnits: $e\n');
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

# **tvetControllerGetLiaisonStats**
> tvetControllerGetLiaisonStats()

Get liaison officer stats

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetLiaisonStats();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetLiaisonStats: $e\n');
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

# **tvetControllerGetPartnerById**
> tvetControllerGetPartnerById(id)

Get partner by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerGetPartnerById(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetPartnerById: $e\n');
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

# **tvetControllerGetPartners**
> tvetControllerGetPartners()

List industry partners

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetPartners();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetPartners: $e\n');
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

# **tvetControllerGetPassRates**
> tvetControllerGetPassRates()

Get competency pass rates

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetPassRates();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetPassRates: $e\n');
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

# **tvetControllerGetPendingAssessmentsCount**
> tvetControllerGetPendingAssessmentsCount()

Get pending assessment count for instructor

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetPendingAssessmentsCount();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetPendingAssessmentsCount: $e\n');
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

# **tvetControllerGetPendingLogbooksCount**
> tvetControllerGetPendingLogbooksCount()

Get count of logbooks pending approval

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetPendingLogbooksCount();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetPendingLogbooksCount: $e\n');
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

# **tvetControllerGetPrincipalStats**
> tvetControllerGetPrincipalStats()

Get principal-level TVET stats

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetPrincipalStats();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetPrincipalStats: $e\n');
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

# **tvetControllerGetStats**
> tvetControllerGetStats()

Get TVET statistics overview

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetStats: $e\n');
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

# **tvetControllerGetStudentProgress**
> tvetControllerGetStudentProgress(studentId, programId)

Get student competency progress for a program

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String studentId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final String programId = programId_example; // String | 

try {
    api.tvetControllerGetStudentProgress(studentId, programId);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetStudentProgress: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **programId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerGetTradeById**
> tvetControllerGetTradeById(id)

Get trade by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerGetTradeById(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetTradeById: $e\n');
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

# **tvetControllerGetTrades**
> tvetControllerGetTrades()

List trades

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetTrades();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetTrades: $e\n');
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

# **tvetControllerGetWorkshopStats**
> tvetControllerGetWorkshopStats()

Get workshop supervisor stats

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();

try {
    api.tvetControllerGetWorkshopStats();
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGetWorkshopStats: $e\n');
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

# **tvetControllerGradeAttachment**
> tvetControllerGradeAttachment(id, gradeAttachmentDto)

Grade an attachment with supervisor and assessor scores

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final GradeAttachmentDto gradeAttachmentDto = ; // GradeAttachmentDto | 

try {
    api.tvetControllerGradeAttachment(id, gradeAttachmentDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerGradeAttachment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **gradeAttachmentDto** | [**GradeAttachmentDto**](GradeAttachmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerStartAttachment**
> tvetControllerStartAttachment(id)

Mark an attachment as started

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.tvetControllerStartAttachment(id);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerStartAttachment: $e\n');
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

# **tvetControllerUpdateAssessment**
> tvetControllerUpdateAssessment(id, updateCompetencyAssessmentDto)

Update a competency assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateCompetencyAssessmentDto updateCompetencyAssessmentDto = ; // UpdateCompetencyAssessmentDto | 

try {
    api.tvetControllerUpdateAssessment(id, updateCompetencyAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerUpdateAssessment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateCompetencyAssessmentDto** | [**UpdateCompetencyAssessmentDto**](UpdateCompetencyAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerUpdateAttachment**
> tvetControllerUpdateAttachment(id, updateAttachmentDto)

Update an attachment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateAttachmentDto updateAttachmentDto = ; // UpdateAttachmentDto | 

try {
    api.tvetControllerUpdateAttachment(id, updateAttachmentDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerUpdateAttachment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateAttachmentDto** | [**UpdateAttachmentDto**](UpdateAttachmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerUpdateCompetencyUnit**
> tvetControllerUpdateCompetencyUnit(id, updateCompetencyUnitDto)

Update a competency unit

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateCompetencyUnitDto updateCompetencyUnitDto = ; // UpdateCompetencyUnitDto | 

try {
    api.tvetControllerUpdateCompetencyUnit(id, updateCompetencyUnitDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerUpdateCompetencyUnit: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateCompetencyUnitDto** | [**UpdateCompetencyUnitDto**](UpdateCompetencyUnitDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerUpdateLogbookEntry**
> tvetControllerUpdateLogbookEntry(id, updateLogbookEntryDto)

Update a logbook entry

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateLogbookEntryDto updateLogbookEntryDto = ; // UpdateLogbookEntryDto | 

try {
    api.tvetControllerUpdateLogbookEntry(id, updateLogbookEntryDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerUpdateLogbookEntry: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateLogbookEntryDto** | [**UpdateLogbookEntryDto**](UpdateLogbookEntryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerUpdatePartner**
> tvetControllerUpdatePartner(id, updatePartnerDto)

Update a partner

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdatePartnerDto updatePartnerDto = ; // UpdatePartnerDto | 

try {
    api.tvetControllerUpdatePartner(id, updatePartnerDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerUpdatePartner: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updatePartnerDto** | [**UpdatePartnerDto**](UpdatePartnerDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **tvetControllerUpdateTrade**
> tvetControllerUpdateTrade(id, updateTradeDto)

Update a trade

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTVETApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateTradeDto updateTradeDto = ; // UpdateTradeDto | 

try {
    api.tvetControllerUpdateTrade(id, updateTradeDto);
} on DioException catch (e) {
    print('Exception when calling TVETApi->tvetControllerUpdateTrade: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateTradeDto** | [**UpdateTradeDto**](UpdateTradeDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

