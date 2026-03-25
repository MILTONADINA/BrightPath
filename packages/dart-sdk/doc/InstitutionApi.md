# brightpath_api.api.InstitutionApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**institutionControllerAppointPrefect**](InstitutionApi.md#institutioncontrollerappointprefect) | **POST** /api/v1/institution/secondary/prefect-board | Appoint a prefect
[**institutionControllerAssignPrefectDuty**](InstitutionApi.md#institutioncontrollerassignprefectduty) | **POST** /api/v1/institution/secondary/prefect-duty-roster | Assign a prefect duty
[**institutionControllerCreateCareerActivity**](InstitutionApi.md#institutioncontrollercreatecareeractivity) | **POST** /api/v1/institution/jss/career-exploration | Create a career exploration activity
[**institutionControllerCreateCareerAssessment**](InstitutionApi.md#institutioncontrollercreatecareerassessment) | **POST** /api/v1/institution/secondary/career-assessments | Create a career assessment
[**institutionControllerCreateClub**](InstitutionApi.md#institutioncontrollercreateclub) | **POST** /api/v1/institution/junior-secondary/clubs | Create a club
[**institutionControllerCreateDailyActivityReport**](InstitutionApi.md#institutioncontrollercreatedailyactivityreport) | **POST** /api/v1/institution/pre-primary/activity-reports | Create a daily activity report
[**institutionControllerCreateJSSAssessment**](InstitutionApi.md#institutioncontrollercreatejssassessment) | **POST** /api/v1/institution/jss/practical-assessments | Create a JSS practical assessment
[**institutionControllerCreatePrePrimaryAssessment**](InstitutionApi.md#institutioncontrollercreatepreprimaryassessment) | **POST** /api/v1/institution/pre-primary/activity-assessments | Create a pre-primary activity assessment
[**institutionControllerCreateSubjectCombination**](InstitutionApi.md#institutioncontrollercreatesubjectcombination) | **POST** /api/v1/institution/secondary/subject-combinations | Create a subject combination
[**institutionControllerCreateUniversityApplication**](InstitutionApi.md#institutioncontrollercreateuniversityapplication) | **POST** /api/v1/institution/secondary/university-applications | Create a university application
[**institutionControllerDeleteClub**](InstitutionApi.md#institutioncontrollerdeleteclub) | **DELETE** /api/v1/institution/junior-secondary/clubs/{id} | Delete a club
[**institutionControllerGetActivePrePrimaryStudents**](InstitutionApi.md#institutioncontrollergetactivepreprimarystudents) | **GET** /api/v1/institution/pre-primary/active-students | Get active pre-primary students
[**institutionControllerGetCareerActivities**](InstitutionApi.md#institutioncontrollergetcareeractivities) | **GET** /api/v1/institution/jss/career-exploration | List career exploration activities
[**institutionControllerGetCareerAssessments**](InstitutionApi.md#institutioncontrollergetcareerassessments) | **GET** /api/v1/institution/secondary/students/{studentId}/career-assessments | Get career assessments for a student
[**institutionControllerGetCareerInterests**](InstitutionApi.md#institutioncontrollergetcareerinterests) | **GET** /api/v1/institution/jss/career-interests | Get career interests
[**institutionControllerGetChildMilestoneProgress**](InstitutionApi.md#institutioncontrollergetchildmilestoneprogress) | **GET** /api/v1/institution/pre-primary/students/{studentId}/milestones | Get milestone progress for a student
[**institutionControllerGetClubMemberships**](InstitutionApi.md#institutioncontrollergetclubmemberships) | **GET** /api/v1/institution/junior-secondary/club-memberships | Get club memberships
[**institutionControllerGetDailyActivityReports**](InstitutionApi.md#institutioncontrollergetdailyactivityreports) | **GET** /api/v1/institution/pre-primary/activity-reports | Get daily activity reports
[**institutionControllerGetDevelopmentalMilestones**](InstitutionApi.md#institutioncontrollergetdevelopmentalmilestones) | **GET** /api/v1/institution/pre-primary/milestones | Get developmental milestones
[**institutionControllerGetFeedingLogs**](InstitutionApi.md#institutioncontrollergetfeedinglogs) | **GET** /api/v1/institution/pre-primary/students/{studentId}/feeding-logs | Get feeding logs for a student
[**institutionControllerGetFormRankings**](InstitutionApi.md#institutioncontrollergetformrankings) | **GET** /api/v1/institution/secondary/form-rankings | Get form rankings
[**institutionControllerGetFormStreams**](InstitutionApi.md#institutioncontrollergetformstreams) | **GET** /api/v1/institution/secondary/form-streams | Get form streams
[**institutionControllerGetJSSAssessments**](InstitutionApi.md#institutioncontrollergetjssassessments) | **GET** /api/v1/institution/jss/practical-assessments | List JSS practical assessments
[**institutionControllerGetJSSScores**](InstitutionApi.md#institutioncontrollergetjssscores) | **GET** /api/v1/institution/jss/practical-scores | Get JSS practical scores
[**institutionControllerGetKCPEModules**](InstitutionApi.md#institutioncontrollergetkcpemodules) | **GET** /api/v1/institution/primary/kcpe-prep | Get KCPE preparation modules
[**institutionControllerGetKCPEProgress**](InstitutionApi.md#institutioncontrollergetkcpeprogress) | **GET** /api/v1/institution/primary/kcpe-progress | Get KCPE progress for a student
[**institutionControllerGetKCPEStats**](InstitutionApi.md#institutioncontrollergetkcpestats) | **GET** /api/v1/institution/primary/kcpe-stats | Get KCPE statistics
[**institutionControllerGetPrePrimaryAssessments**](InstitutionApi.md#institutioncontrollergetpreprimaryassessments) | **GET** /api/v1/institution/pre-primary/activity-assessments | List pre-primary activity assessments
[**institutionControllerGetPrePrimaryStats**](InstitutionApi.md#institutioncontrollergetpreprimarystats) | **GET** /api/v1/institution/pre-primary/activity-assessments/stats | Get pre-primary assessment statistics
[**institutionControllerGetPrefectBoard**](InstitutionApi.md#institutioncontrollergetprefectboard) | **GET** /api/v1/institution/secondary/prefect-board | Get prefect board
[**institutionControllerGetPrefectDutyRoster**](InstitutionApi.md#institutioncontrollergetprefectdutyroster) | **GET** /api/v1/institution/secondary/prefect-duty-roster | Get prefect duty roster
[**institutionControllerGetReadingLevels**](InstitutionApi.md#institutioncontrollergetreadinglevels) | **GET** /api/v1/institution/primary/reading-levels | Get reading levels
[**institutionControllerGetStudentClubs**](InstitutionApi.md#institutioncontrollergetstudentclubs) | **GET** /api/v1/institution/junior-secondary/clubs | List student clubs
[**institutionControllerGetStudentSubjectRegistrations**](InstitutionApi.md#institutioncontrollergetstudentsubjectregistrations) | **GET** /api/v1/institution/secondary/course-registrations | Get student subject registrations
[**institutionControllerGetSubjectCombinations**](InstitutionApi.md#institutioncontrollergetsubjectcombinations) | **GET** /api/v1/institution/secondary/subject-combinations | Get subject combinations
[**institutionControllerGetSubjectPathways**](InstitutionApi.md#institutioncontrollergetsubjectpathways) | **GET** /api/v1/institution/jss/subject-pathways | Get JSS subject pathways
[**institutionControllerGetToiletTrainingLogs**](InstitutionApi.md#institutioncontrollergettoilettraininglogs) | **GET** /api/v1/institution/pre-primary/students/{studentId}/toilet-logs | Get toilet training logs for a student
[**institutionControllerGetUniversityApplications**](InstitutionApi.md#institutioncontrollergetuniversityapplications) | **GET** /api/v1/institution/secondary/university-applications | List university applications
[**institutionControllerJoinClub**](InstitutionApi.md#institutioncontrollerjoinclub) | **POST** /api/v1/institution/junior-secondary/clubs/join | Join a club
[**institutionControllerLeaveClub**](InstitutionApi.md#institutioncontrollerleaveclub) | **POST** /api/v1/institution/junior-secondary/clubs/leave | Leave a club
[**institutionControllerRecordCareerInterest**](InstitutionApi.md#institutioncontrollerrecordcareerinterest) | **POST** /api/v1/institution/jss/career-interests | Record a career interest
[**institutionControllerRecordFeedingLog**](InstitutionApi.md#institutioncontrollerrecordfeedinglog) | **POST** /api/v1/institution/pre-primary/feeding-logs | Record a feeding log
[**institutionControllerRecordJSSScore**](InstitutionApi.md#institutioncontrollerrecordjssscore) | **POST** /api/v1/institution/jss/practical-scores | Record a JSS practical score
[**institutionControllerRecordMilestoneProgress**](InstitutionApi.md#institutioncontrollerrecordmilestoneprogress) | **POST** /api/v1/institution/pre-primary/milestones/progress | Record milestone progress
[**institutionControllerRecordNapLog**](InstitutionApi.md#institutioncontrollerrecordnaplog) | **POST** /api/v1/institution/pre-primary/nap-logs | Record a nap log
[**institutionControllerRecordReadingAssessment**](InstitutionApi.md#institutioncontrollerrecordreadingassessment) | **POST** /api/v1/institution/primary/reading-levels | Record a reading assessment
[**institutionControllerRecordToiletTrainingLog**](InstitutionApi.md#institutioncontrollerrecordtoilettraininglog) | **POST** /api/v1/institution/pre-primary/toilet-logs | Record a toilet training log
[**institutionControllerRegisterSubjectCombination**](InstitutionApi.md#institutioncontrollerregistersubjectcombination) | **POST** /api/v1/institution/secondary/course-registrations | Register for a subject combination
[**institutionControllerRemovePrefect**](InstitutionApi.md#institutioncontrollerremoveprefect) | **DELETE** /api/v1/institution/secondary/prefect-board/{id} | Remove a prefect
[**institutionControllerUpdateClub**](InstitutionApi.md#institutioncontrollerupdateclub) | **PATCH** /api/v1/institution/junior-secondary/clubs/{id} | Update a club
[**institutionControllerUpdateKCPEProgress**](InstitutionApi.md#institutioncontrollerupdatekcpeprogress) | **PATCH** /api/v1/institution/primary/kcpe-progress | Update KCPE progress
[**institutionControllerUpdateUniversityApplication**](InstitutionApi.md#institutioncontrollerupdateuniversityapplication) | **PATCH** /api/v1/institution/secondary/university-applications/{id} | Update a university application
[**institutionControllerWithdrawSubjectCombination**](InstitutionApi.md#institutioncontrollerwithdrawsubjectcombination) | **DELETE** /api/v1/institution/secondary/course-registrations | Withdraw from a subject combination


# **institutionControllerAppointPrefect**
> institutionControllerAppointPrefect(appointPrefectDto)

Appoint a prefect

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final AppointPrefectDto appointPrefectDto = ; // AppointPrefectDto | 

try {
    api.institutionControllerAppointPrefect(appointPrefectDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerAppointPrefect: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **appointPrefectDto** | [**AppointPrefectDto**](AppointPrefectDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerAssignPrefectDuty**
> institutionControllerAssignPrefectDuty(assignPrefectDutyDto)

Assign a prefect duty

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final AssignPrefectDutyDto assignPrefectDutyDto = ; // AssignPrefectDutyDto | 

try {
    api.institutionControllerAssignPrefectDuty(assignPrefectDutyDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerAssignPrefectDuty: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assignPrefectDutyDto** | [**AssignPrefectDutyDto**](AssignPrefectDutyDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerCreateCareerActivity**
> institutionControllerCreateCareerActivity(createCareerActivityDto)

Create a career exploration activity

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final CreateCareerActivityDto createCareerActivityDto = ; // CreateCareerActivityDto | 

try {
    api.institutionControllerCreateCareerActivity(createCareerActivityDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerCreateCareerActivity: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createCareerActivityDto** | [**CreateCareerActivityDto**](CreateCareerActivityDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerCreateCareerAssessment**
> institutionControllerCreateCareerAssessment(createCareerAssessmentDto)

Create a career assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final CreateCareerAssessmentDto createCareerAssessmentDto = ; // CreateCareerAssessmentDto | 

try {
    api.institutionControllerCreateCareerAssessment(createCareerAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerCreateCareerAssessment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createCareerAssessmentDto** | [**CreateCareerAssessmentDto**](CreateCareerAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerCreateClub**
> institutionControllerCreateClub(createClubDto)

Create a club

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final CreateClubDto createClubDto = ; // CreateClubDto | 

try {
    api.institutionControllerCreateClub(createClubDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerCreateClub: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createClubDto** | [**CreateClubDto**](CreateClubDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerCreateDailyActivityReport**
> institutionControllerCreateDailyActivityReport(createDailyReportDto)

Create a daily activity report

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final CreateDailyReportDto createDailyReportDto = ; // CreateDailyReportDto | 

try {
    api.institutionControllerCreateDailyActivityReport(createDailyReportDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerCreateDailyActivityReport: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createDailyReportDto** | [**CreateDailyReportDto**](CreateDailyReportDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerCreateJSSAssessment**
> institutionControllerCreateJSSAssessment(createPracticalAssessmentDto)

Create a JSS practical assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final CreatePracticalAssessmentDto createPracticalAssessmentDto = ; // CreatePracticalAssessmentDto | 

try {
    api.institutionControllerCreateJSSAssessment(createPracticalAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerCreateJSSAssessment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createPracticalAssessmentDto** | [**CreatePracticalAssessmentDto**](CreatePracticalAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerCreatePrePrimaryAssessment**
> institutionControllerCreatePrePrimaryAssessment(createActivityAssessmentDto)

Create a pre-primary activity assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final CreateActivityAssessmentDto createActivityAssessmentDto = ; // CreateActivityAssessmentDto | 

try {
    api.institutionControllerCreatePrePrimaryAssessment(createActivityAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerCreatePrePrimaryAssessment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createActivityAssessmentDto** | [**CreateActivityAssessmentDto**](CreateActivityAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerCreateSubjectCombination**
> institutionControllerCreateSubjectCombination(createSubjectCombinationDto)

Create a subject combination

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final CreateSubjectCombinationDto createSubjectCombinationDto = ; // CreateSubjectCombinationDto | 

try {
    api.institutionControllerCreateSubjectCombination(createSubjectCombinationDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerCreateSubjectCombination: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createSubjectCombinationDto** | [**CreateSubjectCombinationDto**](CreateSubjectCombinationDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerCreateUniversityApplication**
> institutionControllerCreateUniversityApplication(createUniversityApplicationDto)

Create a university application

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final CreateUniversityApplicationDto createUniversityApplicationDto = ; // CreateUniversityApplicationDto | 

try {
    api.institutionControllerCreateUniversityApplication(createUniversityApplicationDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerCreateUniversityApplication: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createUniversityApplicationDto** | [**CreateUniversityApplicationDto**](CreateUniversityApplicationDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerDeleteClub**
> institutionControllerDeleteClub(id)

Delete a club

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String id = id_example; // String | 

try {
    api.institutionControllerDeleteClub(id);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerDeleteClub: $e\n');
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

# **institutionControllerGetActivePrePrimaryStudents**
> institutionControllerGetActivePrePrimaryStudents()

Get active pre-primary students

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();

try {
    api.institutionControllerGetActivePrePrimaryStudents();
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetActivePrePrimaryStudents: $e\n');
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

# **institutionControllerGetCareerActivities**
> institutionControllerGetCareerActivities(category)

List career exploration activities

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String category = category_example; // String | 

try {
    api.institutionControllerGetCareerActivities(category);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetCareerActivities: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **category** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetCareerAssessments**
> institutionControllerGetCareerAssessments(studentId)

Get career assessments for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetCareerAssessments(studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetCareerAssessments: $e\n');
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

# **institutionControllerGetCareerInterests**
> institutionControllerGetCareerInterests(studentId)

Get career interests

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetCareerInterests(studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetCareerInterests: $e\n');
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

# **institutionControllerGetChildMilestoneProgress**
> institutionControllerGetChildMilestoneProgress(studentId)

Get milestone progress for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetChildMilestoneProgress(studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetChildMilestoneProgress: $e\n');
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

# **institutionControllerGetClubMemberships**
> institutionControllerGetClubMemberships(clubId, studentId)

Get club memberships

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String clubId = clubId_example; // String | 
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetClubMemberships(clubId, studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetClubMemberships: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **clubId** | **String**|  | 
 **studentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetDailyActivityReports**
> institutionControllerGetDailyActivityReports(studentId, date)

Get daily activity reports

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 
final String date = date_example; // String | 

try {
    api.institutionControllerGetDailyActivityReports(studentId, date);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetDailyActivityReports: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **date** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetDevelopmentalMilestones**
> institutionControllerGetDevelopmentalMilestones(domain)

Get developmental milestones

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String domain = domain_example; // String | 

try {
    api.institutionControllerGetDevelopmentalMilestones(domain);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetDevelopmentalMilestones: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **domain** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetFeedingLogs**
> institutionControllerGetFeedingLogs(studentId)

Get feeding logs for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetFeedingLogs(studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetFeedingLogs: $e\n');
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

# **institutionControllerGetFormRankings**
> institutionControllerGetFormRankings(academicYearId, term, form, stream)

Get form rankings

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String academicYearId = academicYearId_example; // String | 
final num term = 8.14; // num | 
final num form = 8.14; // num | 
final String stream = stream_example; // String | 

try {
    api.institutionControllerGetFormRankings(academicYearId, term, form, stream);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetFormRankings: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **academicYearId** | **String**|  | 
 **term** | **num**|  | 
 **form** | **num**|  | 
 **stream** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetFormStreams**
> institutionControllerGetFormStreams()

Get form streams

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();

try {
    api.institutionControllerGetFormStreams();
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetFormStreams: $e\n');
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

# **institutionControllerGetJSSAssessments**
> institutionControllerGetJSSAssessments(subject)

List JSS practical assessments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String subject = subject_example; // String | 

try {
    api.institutionControllerGetJSSAssessments(subject);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetJSSAssessments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **subject** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetJSSScores**
> institutionControllerGetJSSScores(assessmentId, studentId)

Get JSS practical scores

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String assessmentId = assessmentId_example; // String | 
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetJSSScores(assessmentId, studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetJSSScores: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assessmentId** | **String**|  | 
 **studentId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetKCPEModules**
> institutionControllerGetKCPEModules(subject)

Get KCPE preparation modules

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String subject = subject_example; // String | 

try {
    api.institutionControllerGetKCPEModules(subject);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetKCPEModules: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **subject** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetKCPEProgress**
> institutionControllerGetKCPEProgress(studentId)

Get KCPE progress for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetKCPEProgress(studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetKCPEProgress: $e\n');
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

# **institutionControllerGetKCPEStats**
> institutionControllerGetKCPEStats()

Get KCPE statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();

try {
    api.institutionControllerGetKCPEStats();
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetKCPEStats: $e\n');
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

# **institutionControllerGetPrePrimaryAssessments**
> institutionControllerGetPrePrimaryAssessments(studentId)

List pre-primary activity assessments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetPrePrimaryAssessments(studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetPrePrimaryAssessments: $e\n');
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

# **institutionControllerGetPrePrimaryStats**
> institutionControllerGetPrePrimaryStats()

Get pre-primary assessment statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();

try {
    api.institutionControllerGetPrePrimaryStats();
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetPrePrimaryStats: $e\n');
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

# **institutionControllerGetPrefectBoard**
> institutionControllerGetPrefectBoard()

Get prefect board

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();

try {
    api.institutionControllerGetPrefectBoard();
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetPrefectBoard: $e\n');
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

# **institutionControllerGetPrefectDutyRoster**
> institutionControllerGetPrefectDutyRoster()

Get prefect duty roster

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();

try {
    api.institutionControllerGetPrefectDutyRoster();
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetPrefectDutyRoster: $e\n');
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

# **institutionControllerGetReadingLevels**
> institutionControllerGetReadingLevels(classId)

Get reading levels

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String classId = classId_example; // String | 

try {
    api.institutionControllerGetReadingLevels(classId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetReadingLevels: $e\n');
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

# **institutionControllerGetStudentClubs**
> institutionControllerGetStudentClubs(category)

List student clubs

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String category = category_example; // String | 

try {
    api.institutionControllerGetStudentClubs(category);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetStudentClubs: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **category** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetStudentSubjectRegistrations**
> institutionControllerGetStudentSubjectRegistrations(studentId)

Get student subject registrations

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 

try {
    api.institutionControllerGetStudentSubjectRegistrations(studentId);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetStudentSubjectRegistrations: $e\n');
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

# **institutionControllerGetSubjectCombinations**
> institutionControllerGetSubjectCombinations()

Get subject combinations

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();

try {
    api.institutionControllerGetSubjectCombinations();
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetSubjectCombinations: $e\n');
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

# **institutionControllerGetSubjectPathways**
> institutionControllerGetSubjectPathways()

Get JSS subject pathways

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();

try {
    api.institutionControllerGetSubjectPathways();
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetSubjectPathways: $e\n');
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

# **institutionControllerGetToiletTrainingLogs**
> institutionControllerGetToiletTrainingLogs(studentId, startDate, endDate)

Get toilet training logs for a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 
final String startDate = startDate_example; // String | 
final String endDate = endDate_example; // String | 

try {
    api.institutionControllerGetToiletTrainingLogs(studentId, startDate, endDate);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetToiletTrainingLogs: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **startDate** | **String**|  | 
 **endDate** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerGetUniversityApplications**
> institutionControllerGetUniversityApplications(studentId, status)

List university applications

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String studentId = studentId_example; // String | 
final String status = status_example; // String | 

try {
    api.institutionControllerGetUniversityApplications(studentId, status);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerGetUniversityApplications: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**|  | 
 **status** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerJoinClub**
> institutionControllerJoinClub(joinClubDto)

Join a club

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final JoinClubDto joinClubDto = ; // JoinClubDto | 

try {
    api.institutionControllerJoinClub(joinClubDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerJoinClub: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **joinClubDto** | [**JoinClubDto**](JoinClubDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerLeaveClub**
> institutionControllerLeaveClub(leaveClubDto)

Leave a club

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final LeaveClubDto leaveClubDto = ; // LeaveClubDto | 

try {
    api.institutionControllerLeaveClub(leaveClubDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerLeaveClub: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **leaveClubDto** | [**LeaveClubDto**](LeaveClubDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRecordCareerInterest**
> institutionControllerRecordCareerInterest(recordCareerInterestDto)

Record a career interest

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final RecordCareerInterestDto recordCareerInterestDto = ; // RecordCareerInterestDto | 

try {
    api.institutionControllerRecordCareerInterest(recordCareerInterestDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRecordCareerInterest: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **recordCareerInterestDto** | [**RecordCareerInterestDto**](RecordCareerInterestDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRecordFeedingLog**
> institutionControllerRecordFeedingLog(recordFeedingLogDto)

Record a feeding log

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final RecordFeedingLogDto recordFeedingLogDto = ; // RecordFeedingLogDto | 

try {
    api.institutionControllerRecordFeedingLog(recordFeedingLogDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRecordFeedingLog: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **recordFeedingLogDto** | [**RecordFeedingLogDto**](RecordFeedingLogDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRecordJSSScore**
> institutionControllerRecordJSSScore(recordPracticalScoreDto)

Record a JSS practical score

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final RecordPracticalScoreDto recordPracticalScoreDto = ; // RecordPracticalScoreDto | 

try {
    api.institutionControllerRecordJSSScore(recordPracticalScoreDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRecordJSSScore: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **recordPracticalScoreDto** | [**RecordPracticalScoreDto**](RecordPracticalScoreDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRecordMilestoneProgress**
> institutionControllerRecordMilestoneProgress(recordMilestoneProgressDto)

Record milestone progress

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final RecordMilestoneProgressDto recordMilestoneProgressDto = ; // RecordMilestoneProgressDto | 

try {
    api.institutionControllerRecordMilestoneProgress(recordMilestoneProgressDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRecordMilestoneProgress: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **recordMilestoneProgressDto** | [**RecordMilestoneProgressDto**](RecordMilestoneProgressDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRecordNapLog**
> institutionControllerRecordNapLog(recordNapLogDto)

Record a nap log

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final RecordNapLogDto recordNapLogDto = ; // RecordNapLogDto | 

try {
    api.institutionControllerRecordNapLog(recordNapLogDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRecordNapLog: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **recordNapLogDto** | [**RecordNapLogDto**](RecordNapLogDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRecordReadingAssessment**
> institutionControllerRecordReadingAssessment(recordReadingAssessmentDto)

Record a reading assessment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final RecordReadingAssessmentDto recordReadingAssessmentDto = ; // RecordReadingAssessmentDto | 

try {
    api.institutionControllerRecordReadingAssessment(recordReadingAssessmentDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRecordReadingAssessment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **recordReadingAssessmentDto** | [**RecordReadingAssessmentDto**](RecordReadingAssessmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRecordToiletTrainingLog**
> institutionControllerRecordToiletTrainingLog(recordToiletLogDto)

Record a toilet training log

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final RecordToiletLogDto recordToiletLogDto = ; // RecordToiletLogDto | 

try {
    api.institutionControllerRecordToiletTrainingLog(recordToiletLogDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRecordToiletTrainingLog: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **recordToiletLogDto** | [**RecordToiletLogDto**](RecordToiletLogDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRegisterSubjectCombination**
> institutionControllerRegisterSubjectCombination(registerSubjectCombinationDto)

Register for a subject combination

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final RegisterSubjectCombinationDto registerSubjectCombinationDto = ; // RegisterSubjectCombinationDto | 

try {
    api.institutionControllerRegisterSubjectCombination(registerSubjectCombinationDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRegisterSubjectCombination: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **registerSubjectCombinationDto** | [**RegisterSubjectCombinationDto**](RegisterSubjectCombinationDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerRemovePrefect**
> institutionControllerRemovePrefect(id)

Remove a prefect

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String id = id_example; // String | 

try {
    api.institutionControllerRemovePrefect(id);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerRemovePrefect: $e\n');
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

# **institutionControllerUpdateClub**
> institutionControllerUpdateClub(id, updateClubDto)

Update a club

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String id = id_example; // String | 
final UpdateClubDto updateClubDto = ; // UpdateClubDto | 

try {
    api.institutionControllerUpdateClub(id, updateClubDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerUpdateClub: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateClubDto** | [**UpdateClubDto**](UpdateClubDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerUpdateKCPEProgress**
> institutionControllerUpdateKCPEProgress(updateKCPEProgressDto)

Update KCPE progress

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final UpdateKCPEProgressDto updateKCPEProgressDto = ; // UpdateKCPEProgressDto | 

try {
    api.institutionControllerUpdateKCPEProgress(updateKCPEProgressDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerUpdateKCPEProgress: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **updateKCPEProgressDto** | [**UpdateKCPEProgressDto**](UpdateKCPEProgressDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerUpdateUniversityApplication**
> institutionControllerUpdateUniversityApplication(id, updateUniversityApplicationDto)

Update a university application

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final String id = id_example; // String | 
final UpdateUniversityApplicationDto updateUniversityApplicationDto = ; // UpdateUniversityApplicationDto | 

try {
    api.institutionControllerUpdateUniversityApplication(id, updateUniversityApplicationDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerUpdateUniversityApplication: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateUniversityApplicationDto** | [**UpdateUniversityApplicationDto**](UpdateUniversityApplicationDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **institutionControllerWithdrawSubjectCombination**
> institutionControllerWithdrawSubjectCombination(withdrawSubjectCombinationDto)

Withdraw from a subject combination

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getInstitutionApi();
final WithdrawSubjectCombinationDto withdrawSubjectCombinationDto = ; // WithdrawSubjectCombinationDto | 

try {
    api.institutionControllerWithdrawSubjectCombination(withdrawSubjectCombinationDto);
} on DioException catch (e) {
    print('Exception when calling InstitutionApi->institutionControllerWithdrawSubjectCombination: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **withdrawSubjectCombinationDto** | [**WithdrawSubjectCombinationDto**](WithdrawSubjectCombinationDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

