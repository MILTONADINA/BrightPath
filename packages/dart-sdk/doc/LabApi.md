# brightpath_api.api.LabApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**labControllerCompleteMaintenance**](LabApi.md#labcontrollercompletemaintenance) | **POST** /api/v1/lab/maintenance/{id}/complete | Complete a maintenance record
[**labControllerCreateChemical**](LabApi.md#labcontrollercreatechemical) | **POST** /api/v1/lab/chemicals | Add a chemical to inventory
[**labControllerCreateEquipment**](LabApi.md#labcontrollercreateequipment) | **POST** /api/v1/lab/equipment | Create lab equipment
[**labControllerCreateMaintenance**](LabApi.md#labcontrollercreatemaintenance) | **POST** /api/v1/lab/maintenance | Create a maintenance record
[**labControllerDeleteEquipment**](LabApi.md#labcontrollerdeleteequipment) | **DELETE** /api/v1/lab/equipment/{id} | Delete lab equipment
[**labControllerFindAllChemicals**](LabApi.md#labcontrollerfindallchemicals) | **GET** /api/v1/lab/chemicals | List chemicals in inventory
[**labControllerFindAllEquipment**](LabApi.md#labcontrollerfindallequipment) | **GET** /api/v1/lab/equipment | List lab equipment
[**labControllerFindAllMaintenance**](LabApi.md#labcontrollerfindallmaintenance) | **GET** /api/v1/lab/maintenance | List maintenance records
[**labControllerFindEquipment**](LabApi.md#labcontrollerfindequipment) | **GET** /api/v1/lab/equipment/{id} | Get equipment by ID
[**labControllerGetStats**](LabApi.md#labcontrollergetstats) | **GET** /api/v1/lab/stats | Get lab statistics
[**labControllerUpdateChemical**](LabApi.md#labcontrollerupdatechemical) | **PATCH** /api/v1/lab/chemicals/{id} | Update a chemical record
[**labControllerUpdateEquipment**](LabApi.md#labcontrollerupdateequipment) | **PATCH** /api/v1/lab/equipment/{id} | Update lab equipment
[**labControllerUpdateEquipmentStatus**](LabApi.md#labcontrollerupdateequipmentstatus) | **PATCH** /api/v1/lab/equipment/{id}/status | Update equipment status


# **labControllerCompleteMaintenance**
> labControllerCompleteMaintenance(id)

Complete a maintenance record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.labControllerCompleteMaintenance(id);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerCompleteMaintenance: $e\n');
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

# **labControllerCreateChemical**
> labControllerCreateChemical(createChemicalDto)

Add a chemical to inventory

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final CreateChemicalDto createChemicalDto = ; // CreateChemicalDto | 

try {
    api.labControllerCreateChemical(createChemicalDto);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerCreateChemical: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createChemicalDto** | [**CreateChemicalDto**](CreateChemicalDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **labControllerCreateEquipment**
> labControllerCreateEquipment(createEquipmentDto)

Create lab equipment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final CreateEquipmentDto createEquipmentDto = ; // CreateEquipmentDto | 

try {
    api.labControllerCreateEquipment(createEquipmentDto);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerCreateEquipment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createEquipmentDto** | [**CreateEquipmentDto**](CreateEquipmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **labControllerCreateMaintenance**
> labControllerCreateMaintenance(createMaintenanceDto)

Create a maintenance record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final CreateMaintenanceDto createMaintenanceDto = ; // CreateMaintenanceDto | 

try {
    api.labControllerCreateMaintenance(createMaintenanceDto);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerCreateMaintenance: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createMaintenanceDto** | [**CreateMaintenanceDto**](CreateMaintenanceDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **labControllerDeleteEquipment**
> labControllerDeleteEquipment(id)

Delete lab equipment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.labControllerDeleteEquipment(id);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerDeleteEquipment: $e\n');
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

# **labControllerFindAllChemicals**
> labControllerFindAllChemicals(category, lowStock)

List chemicals in inventory

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String category = category_example; // String | 
final String lowStock = lowStock_example; // String | 

try {
    api.labControllerFindAllChemicals(category, lowStock);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerFindAllChemicals: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **category** | **String**|  | 
 **lowStock** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **labControllerFindAllEquipment**
> labControllerFindAllEquipment(search, status, category, limit)

List lab equipment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String search = search_example; // String | 
final String status = status_example; // String | 
final String category = category_example; // String | 
final String limit = limit_example; // String | 

try {
    api.labControllerFindAllEquipment(search, status, category, limit);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerFindAllEquipment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **search** | **String**|  | 
 **status** | **String**|  | 
 **category** | **String**|  | 
 **limit** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **labControllerFindAllMaintenance**
> labControllerFindAllMaintenance(equipmentId, status, limit)

List maintenance records

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String equipmentId = equipmentId_example; // String | 
final String status = status_example; // String | 
final String limit = limit_example; // String | 

try {
    api.labControllerFindAllMaintenance(equipmentId, status, limit);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerFindAllMaintenance: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **equipmentId** | **String**|  | 
 **status** | **String**|  | 
 **limit** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **labControllerFindEquipment**
> labControllerFindEquipment(id)

Get equipment by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.labControllerFindEquipment(id);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerFindEquipment: $e\n');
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

# **labControllerGetStats**
> labControllerGetStats()

Get lab statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();

try {
    api.labControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerGetStats: $e\n');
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

# **labControllerUpdateChemical**
> labControllerUpdateChemical(id, updateChemicalDto)

Update a chemical record

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateChemicalDto updateChemicalDto = ; // UpdateChemicalDto | 

try {
    api.labControllerUpdateChemical(id, updateChemicalDto);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerUpdateChemical: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateChemicalDto** | [**UpdateChemicalDto**](UpdateChemicalDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **labControllerUpdateEquipment**
> labControllerUpdateEquipment(id, updateEquipmentDto)

Update lab equipment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateEquipmentDto updateEquipmentDto = ; // UpdateEquipmentDto | 

try {
    api.labControllerUpdateEquipment(id, updateEquipmentDto);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerUpdateEquipment: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateEquipmentDto** | [**UpdateEquipmentDto**](UpdateEquipmentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **labControllerUpdateEquipmentStatus**
> labControllerUpdateEquipmentStatus(id, updateEquipmentStatusDto)

Update equipment status

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLabApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateEquipmentStatusDto updateEquipmentStatusDto = ; // UpdateEquipmentStatusDto | 

try {
    api.labControllerUpdateEquipmentStatus(id, updateEquipmentStatusDto);
} on DioException catch (e) {
    print('Exception when calling LabApi->labControllerUpdateEquipmentStatus: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateEquipmentStatusDto** | [**UpdateEquipmentStatusDto**](UpdateEquipmentStatusDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

