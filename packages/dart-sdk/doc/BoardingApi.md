# brightpath_api.api.BoardingApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**boardingControllerAllocateBed**](BoardingApi.md#boardingcontrollerallocatebed) | **POST** /api/v1/boarding/allocations | Allocate a bed to a student
[**boardingControllerApproveExeat**](BoardingApi.md#boardingcontrollerapproveexeat) | **POST** /api/v1/boarding/exeats/{id}/approve | Approve an exeat request
[**boardingControllerCreateDormitory**](BoardingApi.md#boardingcontrollercreatedormitory) | **POST** /api/v1/boarding/dormitories | Create a new dormitory
[**boardingControllerCreateExeat**](BoardingApi.md#boardingcontrollercreateexeat) | **POST** /api/v1/boarding/exeats | Create a new exeat (leave) request
[**boardingControllerCreateMessBill**](BoardingApi.md#boardingcontrollercreatemessbill) | **POST** /api/v1/boarding/mess-bills | Create a new mess bill
[**boardingControllerCreateRoom**](BoardingApi.md#boardingcontrollercreateroom) | **POST** /api/v1/boarding/rooms | Create a new room in a dormitory
[**boardingControllerDeleteDormitory**](BoardingApi.md#boardingcontrollerdeletedormitory) | **DELETE** /api/v1/boarding/dormitories/{id} | Delete a dormitory
[**boardingControllerDeleteRoom**](BoardingApi.md#boardingcontrollerdeleteroom) | **DELETE** /api/v1/boarding/rooms/{id} | Delete a room
[**boardingControllerEndAllocation**](BoardingApi.md#boardingcontrollerendallocation) | **POST** /api/v1/boarding/allocations/{id}/end | End a bed allocation
[**boardingControllerFindAllDormitories**](BoardingApi.md#boardingcontrollerfindalldormitories) | **GET** /api/v1/boarding/dormitories | List all dormitories with optional filters
[**boardingControllerFindAllRooms**](BoardingApi.md#boardingcontrollerfindallrooms) | **GET** /api/v1/boarding/rooms | List all rooms, optionally filtered by dormitory
[**boardingControllerFindAllocations**](BoardingApi.md#boardingcontrollerfindallocations) | **GET** /api/v1/boarding/allocations | List bed allocations with optional filters
[**boardingControllerFindDormitory**](BoardingApi.md#boardingcontrollerfinddormitory) | **GET** /api/v1/boarding/dormitories/{id} | Get dormitory details by ID
[**boardingControllerFindExeats**](BoardingApi.md#boardingcontrollerfindexeats) | **GET** /api/v1/boarding/exeats | List exeat requests with optional filters
[**boardingControllerFindMessBills**](BoardingApi.md#boardingcontrollerfindmessbills) | **GET** /api/v1/boarding/mess-bills | List mess bills with optional filters
[**boardingControllerGetStats**](BoardingApi.md#boardingcontrollergetstats) | **GET** /api/v1/boarding/stats | Get boarding statistics
[**boardingControllerRecordExeatReturn**](BoardingApi.md#boardingcontrollerrecordexeatreturn) | **POST** /api/v1/boarding/exeats/{id}/return | Record student return from exeat
[**boardingControllerRejectExeat**](BoardingApi.md#boardingcontrollerrejectexeat) | **POST** /api/v1/boarding/exeats/{id}/reject | Reject an exeat request
[**boardingControllerUpdateDormitory**](BoardingApi.md#boardingcontrollerupdatedormitory) | **PATCH** /api/v1/boarding/dormitories/{id} | Update a dormitory
[**boardingControllerUpdateMessBill**](BoardingApi.md#boardingcontrollerupdatemessbill) | **PATCH** /api/v1/boarding/mess-bills/{id} | Update a mess bill
[**boardingControllerUpdateRoom**](BoardingApi.md#boardingcontrollerupdateroom) | **PATCH** /api/v1/boarding/rooms/{id} | Update a room


# **boardingControllerAllocateBed**
> boardingControllerAllocateBed(allocateBedDto)

Allocate a bed to a student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final AllocateBedDto allocateBedDto = ; // AllocateBedDto | 

try {
    api.boardingControllerAllocateBed(allocateBedDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerAllocateBed: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **allocateBedDto** | [**AllocateBedDto**](AllocateBedDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerApproveExeat**
> boardingControllerApproveExeat(id)

Approve an exeat request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.boardingControllerApproveExeat(id);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerApproveExeat: $e\n');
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

# **boardingControllerCreateDormitory**
> boardingControllerCreateDormitory(createDormitoryDto)

Create a new dormitory

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final CreateDormitoryDto createDormitoryDto = ; // CreateDormitoryDto | 

try {
    api.boardingControllerCreateDormitory(createDormitoryDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerCreateDormitory: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createDormitoryDto** | [**CreateDormitoryDto**](CreateDormitoryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerCreateExeat**
> boardingControllerCreateExeat(createExeatRequestDto)

Create a new exeat (leave) request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final CreateExeatRequestDto createExeatRequestDto = ; // CreateExeatRequestDto | 

try {
    api.boardingControllerCreateExeat(createExeatRequestDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerCreateExeat: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createExeatRequestDto** | [**CreateExeatRequestDto**](CreateExeatRequestDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerCreateMessBill**
> boardingControllerCreateMessBill(createMessBillDto)

Create a new mess bill

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final CreateMessBillDto createMessBillDto = ; // CreateMessBillDto | 

try {
    api.boardingControllerCreateMessBill(createMessBillDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerCreateMessBill: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createMessBillDto** | [**CreateMessBillDto**](CreateMessBillDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerCreateRoom**
> boardingControllerCreateRoom(createRoomDto)

Create a new room in a dormitory

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final CreateRoomDto createRoomDto = ; // CreateRoomDto | 

try {
    api.boardingControllerCreateRoom(createRoomDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerCreateRoom: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createRoomDto** | [**CreateRoomDto**](CreateRoomDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerDeleteDormitory**
> boardingControllerDeleteDormitory(id)

Delete a dormitory

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.boardingControllerDeleteDormitory(id);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerDeleteDormitory: $e\n');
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

# **boardingControllerDeleteRoom**
> boardingControllerDeleteRoom(id)

Delete a room

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.boardingControllerDeleteRoom(id);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerDeleteRoom: $e\n');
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

# **boardingControllerEndAllocation**
> boardingControllerEndAllocation(id, endAllocationDto)

End a bed allocation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final EndAllocationDto endAllocationDto = ; // EndAllocationDto | 

try {
    api.boardingControllerEndAllocation(id, endAllocationDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerEndAllocation: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **endAllocationDto** | [**EndAllocationDto**](EndAllocationDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerFindAllDormitories**
> boardingControllerFindAllDormitories(type, isActive)

List all dormitories with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String type = type_example; // String | Filter by gender restriction type
final String isActive = isActive_example; // String | Filter by active status

try {
    api.boardingControllerFindAllDormitories(type, isActive);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerFindAllDormitories: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **type** | **String**| Filter by gender restriction type | [optional] 
 **isActive** | **String**| Filter by active status | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerFindAllRooms**
> boardingControllerFindAllRooms(dormitoryId)

List all rooms, optionally filtered by dormitory

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String dormitoryId = dormitoryId_example; // String | Filter by dormitory ID

try {
    api.boardingControllerFindAllRooms(dormitoryId);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerFindAllRooms: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **dormitoryId** | **String**| Filter by dormitory ID | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerFindAllocations**
> boardingControllerFindAllocations(roomId, studentId, status)

List bed allocations with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String roomId = roomId_example; // String | Filter by room ID
final String studentId = studentId_example; // String | Filter by student ID
final String status = status_example; // String | Filter by allocation status

try {
    api.boardingControllerFindAllocations(roomId, studentId, status);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerFindAllocations: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **roomId** | **String**| Filter by room ID | [optional] 
 **studentId** | **String**| Filter by student ID | [optional] 
 **status** | **String**| Filter by allocation status | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerFindDormitory**
> boardingControllerFindDormitory(id)

Get dormitory details by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.boardingControllerFindDormitory(id);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerFindDormitory: $e\n');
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

# **boardingControllerFindExeats**
> boardingControllerFindExeats(studentId, status, fromDate, toDate)

List exeat requests with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String studentId = studentId_example; // String | Filter by student ID
final String status = status_example; // String | Filter by status
final String fromDate = fromDate_example; // String | Filter from date
final String toDate = toDate_example; // String | Filter to date

try {
    api.boardingControllerFindExeats(studentId, status, fromDate, toDate);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerFindExeats: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**| Filter by student ID | [optional] 
 **status** | **String**| Filter by status | [optional] 
 **fromDate** | **String**| Filter from date | [optional] 
 **toDate** | **String**| Filter to date | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerFindMessBills**
> boardingControllerFindMessBills(hostelAllocationId, status)

List mess bills with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String hostelAllocationId = hostelAllocationId_example; // String | Filter by hostel allocation ID
final String status = status_example; // String | Filter by payment status

try {
    api.boardingControllerFindMessBills(hostelAllocationId, status);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerFindMessBills: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **hostelAllocationId** | **String**| Filter by hostel allocation ID | [optional] 
 **status** | **String**| Filter by payment status | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerGetStats**
> boardingControllerGetStats()

Get boarding statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();

try {
    api.boardingControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerGetStats: $e\n');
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

# **boardingControllerRecordExeatReturn**
> boardingControllerRecordExeatReturn(id)

Record student return from exeat

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.boardingControllerRecordExeatReturn(id);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerRecordExeatReturn: $e\n');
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

# **boardingControllerRejectExeat**
> boardingControllerRejectExeat(id, rejectExeatDto)

Reject an exeat request

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final RejectExeatDto rejectExeatDto = ; // RejectExeatDto | 

try {
    api.boardingControllerRejectExeat(id, rejectExeatDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerRejectExeat: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **rejectExeatDto** | [**RejectExeatDto**](RejectExeatDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerUpdateDormitory**
> boardingControllerUpdateDormitory(id, updateDormitoryDto)

Update a dormitory

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateDormitoryDto updateDormitoryDto = ; // UpdateDormitoryDto | 

try {
    api.boardingControllerUpdateDormitory(id, updateDormitoryDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerUpdateDormitory: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateDormitoryDto** | [**UpdateDormitoryDto**](UpdateDormitoryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerUpdateMessBill**
> boardingControllerUpdateMessBill(id, updateMessBillDto)

Update a mess bill

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateMessBillDto updateMessBillDto = ; // UpdateMessBillDto | 

try {
    api.boardingControllerUpdateMessBill(id, updateMessBillDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerUpdateMessBill: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateMessBillDto** | [**UpdateMessBillDto**](UpdateMessBillDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **boardingControllerUpdateRoom**
> boardingControllerUpdateRoom(id, updateRoomDto)

Update a room

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getBoardingApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateRoomDto updateRoomDto = ; // UpdateRoomDto | 

try {
    api.boardingControllerUpdateRoom(id, updateRoomDto);
} on DioException catch (e) {
    print('Exception when calling BoardingApi->boardingControllerUpdateRoom: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateRoomDto** | [**UpdateRoomDto**](UpdateRoomDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

