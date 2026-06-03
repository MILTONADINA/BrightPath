# brightpath_api.api.AssetsApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**assetsControllerAssignAsset**](AssetsApi.md#assetscontrollerassignasset) | **POST** /api/v1/assets/{id}/assign | Assign asset to a user
[**assetsControllerCreate**](AssetsApi.md#assetscontrollercreate) | **POST** /api/v1/assets | Create an asset
[**assetsControllerCreateCategory**](AssetsApi.md#assetscontrollercreatecategory) | **POST** /api/v1/assets/categories | Create an asset category
[**assetsControllerDeleteCategory**](AssetsApi.md#assetscontrollerdeletecategory) | **DELETE** /api/v1/assets/categories/{id} | Delete an asset category
[**assetsControllerFindAll**](AssetsApi.md#assetscontrollerfindall) | **GET** /api/v1/assets | List assets with filters and pagination
[**assetsControllerFindOne**](AssetsApi.md#assetscontrollerfindone) | **GET** /api/v1/assets/{id} | Get asset by ID
[**assetsControllerGetCategories**](AssetsApi.md#assetscontrollergetcategories) | **GET** /api/v1/assets/categories | List asset categories
[**assetsControllerGetStats**](AssetsApi.md#assetscontrollergetstats) | **GET** /api/v1/assets/stats/overview | Get asset statistics
[**assetsControllerRemove**](AssetsApi.md#assetscontrollerremove) | **DELETE** /api/v1/assets/{id} | Delete an asset
[**assetsControllerTransferAssets**](AssetsApi.md#assetscontrollertransferassets) | **POST** /api/v1/assets/transfer | Transfer assets between users
[**assetsControllerUnassignAsset**](AssetsApi.md#assetscontrollerunassignasset) | **POST** /api/v1/assets/{id}/unassign | Unassign asset from user
[**assetsControllerUpdate**](AssetsApi.md#assetscontrollerupdate) | **PATCH** /api/v1/assets/{id} | Update an asset
[**assetsControllerUpdateCategory**](AssetsApi.md#assetscontrollerupdatecategory) | **PATCH** /api/v1/assets/categories/{id} | Update an asset category


# **assetsControllerAssignAsset**
> assetsControllerAssignAsset(id, assignAssetDto)

Assign asset to a user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final AssignAssetDto assignAssetDto = ; // AssignAssetDto | 

try {
    api.assetsControllerAssignAsset(id, assignAssetDto);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerAssignAsset: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **assignAssetDto** | [**AssignAssetDto**](AssignAssetDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assetsControllerCreate**
> assetsControllerCreate(createAssetDto)

Create an asset

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final CreateAssetDto createAssetDto = ; // CreateAssetDto | 

try {
    api.assetsControllerCreate(createAssetDto);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerCreate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAssetDto** | [**CreateAssetDto**](CreateAssetDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assetsControllerCreateCategory**
> assetsControllerCreateCategory(createAssetCategoryDto)

Create an asset category

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final CreateAssetCategoryDto createAssetCategoryDto = ; // CreateAssetCategoryDto | 

try {
    api.assetsControllerCreateCategory(createAssetCategoryDto);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerCreateCategory: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createAssetCategoryDto** | [**CreateAssetCategoryDto**](CreateAssetCategoryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assetsControllerDeleteCategory**
> assetsControllerDeleteCategory(id)

Delete an asset category

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.assetsControllerDeleteCategory(id);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerDeleteCategory: $e\n');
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

# **assetsControllerFindAll**
> assetsControllerFindAll(categoryId, status, assignedTo, search, page, limit)

List assets with filters and pagination

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final String categoryId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | Filter by category ID
final String status = status_example; // String | Filter by status
final String assignedTo = assignedTo_example; // String | Filter by assigned user
final String search = search_example; // String | Search term
final String page = 1; // String | Page number
final String limit = 20; // String | Results per page

try {
    api.assetsControllerFindAll(categoryId, status, assignedTo, search, page, limit);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerFindAll: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **categoryId** | **String**| Filter by category ID | [optional] 
 **status** | **String**| Filter by status | [optional] 
 **assignedTo** | **String**| Filter by assigned user | [optional] 
 **search** | **String**| Search term | [optional] 
 **page** | **String**| Page number | [optional] 
 **limit** | **String**| Results per page | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assetsControllerFindOne**
> assetsControllerFindOne(id)

Get asset by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.assetsControllerFindOne(id);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerFindOne: $e\n');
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

# **assetsControllerGetCategories**
> assetsControllerGetCategories()

List asset categories

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();

try {
    api.assetsControllerGetCategories();
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerGetCategories: $e\n');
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

# **assetsControllerGetStats**
> assetsControllerGetStats()

Get asset statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();

try {
    api.assetsControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerGetStats: $e\n');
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

# **assetsControllerRemove**
> assetsControllerRemove(id)

Delete an asset

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.assetsControllerRemove(id);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerRemove: $e\n');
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

# **assetsControllerTransferAssets**
> assetsControllerTransferAssets(transferAssetsDto)

Transfer assets between users

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final TransferAssetsDto transferAssetsDto = ; // TransferAssetsDto | 

try {
    api.assetsControllerTransferAssets(transferAssetsDto);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerTransferAssets: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **transferAssetsDto** | [**TransferAssetsDto**](TransferAssetsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assetsControllerUnassignAsset**
> assetsControllerUnassignAsset(id)

Unassign asset from user

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.assetsControllerUnassignAsset(id);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerUnassignAsset: $e\n');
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

# **assetsControllerUpdate**
> assetsControllerUpdate(id, updateAssetDto)

Update an asset

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateAssetDto updateAssetDto = ; // UpdateAssetDto | 

try {
    api.assetsControllerUpdate(id, updateAssetDto);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerUpdate: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateAssetDto** | [**UpdateAssetDto**](UpdateAssetDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **assetsControllerUpdateCategory**
> assetsControllerUpdateCategory(id, updateAssetCategoryDto)

Update an asset category

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getAssetsApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateAssetCategoryDto updateAssetCategoryDto = ; // UpdateAssetCategoryDto | 

try {
    api.assetsControllerUpdateCategory(id, updateAssetCategoryDto);
} on DioException catch (e) {
    print('Exception when calling AssetsApi->assetsControllerUpdateCategory: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateAssetCategoryDto** | [**UpdateAssetCategoryDto**](UpdateAssetCategoryDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

