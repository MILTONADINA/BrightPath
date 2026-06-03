# brightpath_api.api.TransportApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**transportControllerAddRouteStop**](TransportApi.md#transportcontrolleraddroutestop) | **POST** /api/v1/transport/routes/{routeId}/stops | Add a stop to a route
[**transportControllerAssignDriverToVehicle**](TransportApi.md#transportcontrollerassigndrivertovehicle) | **POST** /api/v1/transport/drivers/{driverId}/assign-vehicle | Assign a driver to a vehicle
[**transportControllerAssignStudent**](TransportApi.md#transportcontrollerassignstudent) | **POST** /api/v1/transport/assignments | Assign a student to a transport route
[**transportControllerCreateDriver**](TransportApi.md#transportcontrollercreatedriver) | **POST** /api/v1/transport/drivers | Create a driver
[**transportControllerCreateRoute**](TransportApi.md#transportcontrollercreateroute) | **POST** /api/v1/transport/routes | Create a transport route
[**transportControllerCreateVehicle**](TransportApi.md#transportcontrollercreatevehicle) | **POST** /api/v1/transport/vehicles | Create a vehicle
[**transportControllerDeleteDriver**](TransportApi.md#transportcontrollerdeletedriver) | **DELETE** /api/v1/transport/drivers/{id} | Delete a driver
[**transportControllerDeleteRoute**](TransportApi.md#transportcontrollerdeleteroute) | **DELETE** /api/v1/transport/routes/{id} | Delete a route
[**transportControllerDeleteRouteStop**](TransportApi.md#transportcontrollerdeleteroutestop) | **DELETE** /api/v1/transport/stops/{id} | Delete a route stop
[**transportControllerDeleteVehicle**](TransportApi.md#transportcontrollerdeletevehicle) | **DELETE** /api/v1/transport/vehicles/{id} | Delete a vehicle
[**transportControllerEndDriverAssignment**](TransportApi.md#transportcontrollerenddriverassignment) | **POST** /api/v1/transport/driver-assignments/{id}/end | End a driver-vehicle assignment
[**transportControllerFindAllDrivers**](TransportApi.md#transportcontrollerfindalldrivers) | **GET** /api/v1/transport/drivers | List all drivers
[**transportControllerFindAllRoutes**](TransportApi.md#transportcontrollerfindallroutes) | **GET** /api/v1/transport/routes | List all routes
[**transportControllerFindAllVehicles**](TransportApi.md#transportcontrollerfindallvehicles) | **GET** /api/v1/transport/vehicles | List all vehicles
[**transportControllerFindAssignments**](TransportApi.md#transportcontrollerfindassignments) | **GET** /api/v1/transport/assignments | List student transport assignments
[**transportControllerFindDriver**](TransportApi.md#transportcontrollerfinddriver) | **GET** /api/v1/transport/drivers/{id} | Get driver by ID
[**transportControllerFindRoute**](TransportApi.md#transportcontrollerfindroute) | **GET** /api/v1/transport/routes/{id} | Get route by ID
[**transportControllerFindVehicle**](TransportApi.md#transportcontrollerfindvehicle) | **GET** /api/v1/transport/vehicles/{id} | Get vehicle by ID
[**transportControllerGetStats**](TransportApi.md#transportcontrollergetstats) | **GET** /api/v1/transport/stats | Get transport statistics
[**transportControllerRemoveStudentAssignment**](TransportApi.md#transportcontrollerremovestudentassignment) | **DELETE** /api/v1/transport/assignments/{id} | Remove student from transport route
[**transportControllerReorderStops**](TransportApi.md#transportcontrollerreorderstops) | **POST** /api/v1/transport/routes/{routeId}/stops/reorder | Reorder stops on a route
[**transportControllerUpdateDriver**](TransportApi.md#transportcontrollerupdatedriver) | **PATCH** /api/v1/transport/drivers/{id} | Update a driver
[**transportControllerUpdateRoute**](TransportApi.md#transportcontrollerupdateroute) | **PATCH** /api/v1/transport/routes/{id} | Update a route
[**transportControllerUpdateRouteStop**](TransportApi.md#transportcontrollerupdateroutestop) | **PATCH** /api/v1/transport/stops/{id} | Update a route stop
[**transportControllerUpdateVehicle**](TransportApi.md#transportcontrollerupdatevehicle) | **PATCH** /api/v1/transport/vehicles/{id} | Update a vehicle


# **transportControllerAddRouteStop**
> transportControllerAddRouteStop(routeId, createRouteStopDto)

Add a stop to a route

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String routeId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final CreateRouteStopDto createRouteStopDto = ; // CreateRouteStopDto | 

try {
    api.transportControllerAddRouteStop(routeId, createRouteStopDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerAddRouteStop: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **routeId** | **String**|  | 
 **createRouteStopDto** | [**CreateRouteStopDto**](CreateRouteStopDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerAssignDriverToVehicle**
> transportControllerAssignDriverToVehicle(driverId, assignDriverToVehicleDto)

Assign a driver to a vehicle

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String driverId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final AssignDriverToVehicleDto assignDriverToVehicleDto = ; // AssignDriverToVehicleDto | 

try {
    api.transportControllerAssignDriverToVehicle(driverId, assignDriverToVehicleDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerAssignDriverToVehicle: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **driverId** | **String**|  | 
 **assignDriverToVehicleDto** | [**AssignDriverToVehicleDto**](AssignDriverToVehicleDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerAssignStudent**
> transportControllerAssignStudent(assignStudentDto)

Assign a student to a transport route

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final AssignStudentDto assignStudentDto = ; // AssignStudentDto | 

try {
    api.transportControllerAssignStudent(assignStudentDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerAssignStudent: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **assignStudentDto** | [**AssignStudentDto**](AssignStudentDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerCreateDriver**
> transportControllerCreateDriver(createDriverDto)

Create a driver

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final CreateDriverDto createDriverDto = ; // CreateDriverDto | 

try {
    api.transportControllerCreateDriver(createDriverDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerCreateDriver: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createDriverDto** | [**CreateDriverDto**](CreateDriverDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerCreateRoute**
> transportControllerCreateRoute(createRouteDto)

Create a transport route

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final CreateRouteDto createRouteDto = ; // CreateRouteDto | 

try {
    api.transportControllerCreateRoute(createRouteDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerCreateRoute: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createRouteDto** | [**CreateRouteDto**](CreateRouteDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerCreateVehicle**
> transportControllerCreateVehicle(createVehicleDto)

Create a vehicle

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final CreateVehicleDto createVehicleDto = ; // CreateVehicleDto | 

try {
    api.transportControllerCreateVehicle(createVehicleDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerCreateVehicle: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createVehicleDto** | [**CreateVehicleDto**](CreateVehicleDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerDeleteDriver**
> transportControllerDeleteDriver(id)

Delete a driver

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerDeleteDriver(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerDeleteDriver: $e\n');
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

# **transportControllerDeleteRoute**
> transportControllerDeleteRoute(id)

Delete a route

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerDeleteRoute(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerDeleteRoute: $e\n');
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

# **transportControllerDeleteRouteStop**
> transportControllerDeleteRouteStop(id)

Delete a route stop

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerDeleteRouteStop(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerDeleteRouteStop: $e\n');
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

# **transportControllerDeleteVehicle**
> transportControllerDeleteVehicle(id)

Delete a vehicle

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerDeleteVehicle(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerDeleteVehicle: $e\n');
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

# **transportControllerEndDriverAssignment**
> transportControllerEndDriverAssignment(id)

End a driver-vehicle assignment

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerEndDriverAssignment(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerEndDriverAssignment: $e\n');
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

# **transportControllerFindAllDrivers**
> transportControllerFindAllDrivers(status, search)

List all drivers

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String status = status_example; // String | 
final String search = search_example; // String | 

try {
    api.transportControllerFindAllDrivers(status, search);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerFindAllDrivers: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **status** | **String**|  | 
 **search** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerFindAllRoutes**
> transportControllerFindAllRoutes(vehicleRegistration, active)

List all routes

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String vehicleRegistration = vehicleRegistration_example; // String | 
final String active = active_example; // String | 

try {
    api.transportControllerFindAllRoutes(vehicleRegistration, active);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerFindAllRoutes: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **vehicleRegistration** | **String**|  | 
 **active** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerFindAllVehicles**
> transportControllerFindAllVehicles(status, search)

List all vehicles

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String status = status_example; // String | 
final String search = search_example; // String | 

try {
    api.transportControllerFindAllVehicles(status, search);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerFindAllVehicles: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **status** | **String**|  | 
 **search** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerFindAssignments**
> transportControllerFindAssignments(routeId, studentId, active)

List student transport assignments

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String routeId = routeId_example; // String | 
final String studentId = studentId_example; // String | 
final String active = active_example; // String | 

try {
    api.transportControllerFindAssignments(routeId, studentId, active);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerFindAssignments: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **routeId** | **String**|  | 
 **studentId** | **String**|  | 
 **active** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerFindDriver**
> transportControllerFindDriver(id)

Get driver by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerFindDriver(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerFindDriver: $e\n');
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

# **transportControllerFindRoute**
> transportControllerFindRoute(id)

Get route by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerFindRoute(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerFindRoute: $e\n');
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

# **transportControllerFindVehicle**
> transportControllerFindVehicle(id)

Get vehicle by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerFindVehicle(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerFindVehicle: $e\n');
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

# **transportControllerGetStats**
> transportControllerGetStats()

Get transport statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();

try {
    api.transportControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerGetStats: $e\n');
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

# **transportControllerRemoveStudentAssignment**
> transportControllerRemoveStudentAssignment(id)

Remove student from transport route

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.transportControllerRemoveStudentAssignment(id);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerRemoveStudentAssignment: $e\n');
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

# **transportControllerReorderStops**
> transportControllerReorderStops(routeId, reorderStopsDto)

Reorder stops on a route

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String routeId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final ReorderStopsDto reorderStopsDto = ; // ReorderStopsDto | 

try {
    api.transportControllerReorderStops(routeId, reorderStopsDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerReorderStops: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **routeId** | **String**|  | 
 **reorderStopsDto** | [**ReorderStopsDto**](ReorderStopsDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerUpdateDriver**
> transportControllerUpdateDriver(id, updateDriverDto)

Update a driver

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateDriverDto updateDriverDto = ; // UpdateDriverDto | 

try {
    api.transportControllerUpdateDriver(id, updateDriverDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerUpdateDriver: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateDriverDto** | [**UpdateDriverDto**](UpdateDriverDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerUpdateRoute**
> transportControllerUpdateRoute(id, updateRouteDto)

Update a route

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateRouteDto updateRouteDto = ; // UpdateRouteDto | 

try {
    api.transportControllerUpdateRoute(id, updateRouteDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerUpdateRoute: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateRouteDto** | [**UpdateRouteDto**](UpdateRouteDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerUpdateRouteStop**
> transportControllerUpdateRouteStop(id, updateRouteStopDto)

Update a route stop

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateRouteStopDto updateRouteStopDto = ; // UpdateRouteStopDto | 

try {
    api.transportControllerUpdateRouteStop(id, updateRouteStopDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerUpdateRouteStop: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateRouteStopDto** | [**UpdateRouteStopDto**](UpdateRouteStopDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **transportControllerUpdateVehicle**
> transportControllerUpdateVehicle(id, updateVehicleDto)

Update a vehicle

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getTransportApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateVehicleDto updateVehicleDto = ; // UpdateVehicleDto | 

try {
    api.transportControllerUpdateVehicle(id, updateVehicleDto);
} on DioException catch (e) {
    print('Exception when calling TransportApi->transportControllerUpdateVehicle: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateVehicleDto** | [**UpdateVehicleDto**](UpdateVehicleDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

