import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for LabApi
void main() {
  final instance = BrightpathApi().getLabApi();

  group(LabApi, () {
    // Complete a maintenance record
    //
    //Future labControllerCompleteMaintenance(String id) async
    test('test labControllerCompleteMaintenance', () async {
      // TODO
    });

    // Add a chemical to inventory
    //
    //Future labControllerCreateChemical(CreateChemicalDto createChemicalDto) async
    test('test labControllerCreateChemical', () async {
      // TODO
    });

    // Create lab equipment
    //
    //Future labControllerCreateEquipment(CreateEquipmentDto createEquipmentDto) async
    test('test labControllerCreateEquipment', () async {
      // TODO
    });

    // Create a maintenance record
    //
    //Future labControllerCreateMaintenance(CreateMaintenanceDto createMaintenanceDto) async
    test('test labControllerCreateMaintenance', () async {
      // TODO
    });

    // Delete lab equipment
    //
    //Future labControllerDeleteEquipment(String id) async
    test('test labControllerDeleteEquipment', () async {
      // TODO
    });

    // List chemicals in inventory
    //
    //Future labControllerFindAllChemicals(String category, String lowStock) async
    test('test labControllerFindAllChemicals', () async {
      // TODO
    });

    // List lab equipment
    //
    //Future labControllerFindAllEquipment(String search, String status, String category, String limit) async
    test('test labControllerFindAllEquipment', () async {
      // TODO
    });

    // List maintenance records
    //
    //Future labControllerFindAllMaintenance(String equipmentId, String status, String limit) async
    test('test labControllerFindAllMaintenance', () async {
      // TODO
    });

    // Get equipment by ID
    //
    //Future labControllerFindEquipment(String id) async
    test('test labControllerFindEquipment', () async {
      // TODO
    });

    // Get lab statistics
    //
    //Future labControllerGetStats() async
    test('test labControllerGetStats', () async {
      // TODO
    });

    // Update a chemical record
    //
    //Future labControllerUpdateChemical(String id, UpdateChemicalDto updateChemicalDto) async
    test('test labControllerUpdateChemical', () async {
      // TODO
    });

    // Update lab equipment
    //
    //Future labControllerUpdateEquipment(String id, UpdateEquipmentDto updateEquipmentDto) async
    test('test labControllerUpdateEquipment', () async {
      // TODO
    });

    // Update equipment status
    //
    //Future labControllerUpdateEquipmentStatus(String id, UpdateEquipmentStatusDto updateEquipmentStatusDto) async
    test('test labControllerUpdateEquipmentStatus', () async {
      // TODO
    });

  });
}
