import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for TransportApi
void main() {
  final instance = BrightpathApi().getTransportApi();

  group(TransportApi, () {
    // Add a stop to a route
    //
    //Future transportControllerAddRouteStop(String routeId, CreateRouteStopDto createRouteStopDto) async
    test('test transportControllerAddRouteStop', () async {
      // TODO
    });

    // Assign a driver to a vehicle
    //
    //Future transportControllerAssignDriverToVehicle(String driverId, AssignDriverToVehicleDto assignDriverToVehicleDto) async
    test('test transportControllerAssignDriverToVehicle', () async {
      // TODO
    });

    // Assign a student to a transport route
    //
    //Future transportControllerAssignStudent(AssignStudentDto assignStudentDto) async
    test('test transportControllerAssignStudent', () async {
      // TODO
    });

    // Create a driver
    //
    //Future transportControllerCreateDriver(CreateDriverDto createDriverDto) async
    test('test transportControllerCreateDriver', () async {
      // TODO
    });

    // Create a transport route
    //
    //Future transportControllerCreateRoute(CreateRouteDto createRouteDto) async
    test('test transportControllerCreateRoute', () async {
      // TODO
    });

    // Create a vehicle
    //
    //Future transportControllerCreateVehicle(CreateVehicleDto createVehicleDto) async
    test('test transportControllerCreateVehicle', () async {
      // TODO
    });

    // Delete a driver
    //
    //Future transportControllerDeleteDriver(String id) async
    test('test transportControllerDeleteDriver', () async {
      // TODO
    });

    // Delete a route
    //
    //Future transportControllerDeleteRoute(String id) async
    test('test transportControllerDeleteRoute', () async {
      // TODO
    });

    // Delete a route stop
    //
    //Future transportControllerDeleteRouteStop(String id) async
    test('test transportControllerDeleteRouteStop', () async {
      // TODO
    });

    // Delete a vehicle
    //
    //Future transportControllerDeleteVehicle(String id) async
    test('test transportControllerDeleteVehicle', () async {
      // TODO
    });

    // End a driver-vehicle assignment
    //
    //Future transportControllerEndDriverAssignment(String id) async
    test('test transportControllerEndDriverAssignment', () async {
      // TODO
    });

    // List all drivers
    //
    //Future transportControllerFindAllDrivers(String status, String search) async
    test('test transportControllerFindAllDrivers', () async {
      // TODO
    });

    // List all routes
    //
    //Future transportControllerFindAllRoutes(String vehicleRegistration, String active) async
    test('test transportControllerFindAllRoutes', () async {
      // TODO
    });

    // List all vehicles
    //
    //Future transportControllerFindAllVehicles(String status, String search) async
    test('test transportControllerFindAllVehicles', () async {
      // TODO
    });

    // List student transport assignments
    //
    //Future transportControllerFindAssignments(String routeId, String studentId, String active) async
    test('test transportControllerFindAssignments', () async {
      // TODO
    });

    // Get driver by ID
    //
    //Future transportControllerFindDriver(String id) async
    test('test transportControllerFindDriver', () async {
      // TODO
    });

    // Get route by ID
    //
    //Future transportControllerFindRoute(String id) async
    test('test transportControllerFindRoute', () async {
      // TODO
    });

    // Get vehicle by ID
    //
    //Future transportControllerFindVehicle(String id) async
    test('test transportControllerFindVehicle', () async {
      // TODO
    });

    // Get transport statistics
    //
    //Future transportControllerGetStats() async
    test('test transportControllerGetStats', () async {
      // TODO
    });

    // Remove student from transport route
    //
    //Future transportControllerRemoveStudentAssignment(String id) async
    test('test transportControllerRemoveStudentAssignment', () async {
      // TODO
    });

    // Reorder stops on a route
    //
    //Future transportControllerReorderStops(String routeId, ReorderStopsDto reorderStopsDto) async
    test('test transportControllerReorderStops', () async {
      // TODO
    });

    // Update a driver
    //
    //Future transportControllerUpdateDriver(String id, UpdateDriverDto updateDriverDto) async
    test('test transportControllerUpdateDriver', () async {
      // TODO
    });

    // Update a route
    //
    //Future transportControllerUpdateRoute(String id, UpdateRouteDto updateRouteDto) async
    test('test transportControllerUpdateRoute', () async {
      // TODO
    });

    // Update a route stop
    //
    //Future transportControllerUpdateRouteStop(String id, UpdateRouteStopDto updateRouteStopDto) async
    test('test transportControllerUpdateRouteStop', () async {
      // TODO
    });

    // Update a vehicle
    //
    //Future transportControllerUpdateVehicle(String id, UpdateVehicleDto updateVehicleDto) async
    test('test transportControllerUpdateVehicle', () async {
      // TODO
    });

  });
}
