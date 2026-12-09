//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_class_activation_row_dto.g.dart';

/// AssetJourneyClassActivationRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [assetCategoryId]
/// * [version]
/// * [deviceNetwork]
/// * [partLeadTimeDays]
/// * [maintenanceLeadTimeDays]
/// * [powerEnvironment]
/// * [scannerAvailable]
/// * [localUnit]
/// * [localCurrency]
/// * [procurementAccountingRef]
/// * [specialistSafetyRef]
/// * [recordedBy]
/// * [intentId]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class AssetJourneyClassActivationRowDto
    implements
        Built<
          AssetJourneyClassActivationRowDto,
          AssetJourneyClassActivationRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'asset_category_id')
  String get assetCategoryId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'device_network')
  String get deviceNetwork;

  @BuiltValueField(wireName: r'part_lead_time_days')
  int get partLeadTimeDays;

  @BuiltValueField(wireName: r'maintenance_lead_time_days')
  int get maintenanceLeadTimeDays;

  @BuiltValueField(wireName: r'power_environment')
  String get powerEnvironment;

  @BuiltValueField(wireName: r'scanner_available')
  bool get scannerAvailable;

  @BuiltValueField(wireName: r'local_unit')
  String get localUnit;

  @BuiltValueField(wireName: r'local_currency')
  String get localCurrency;

  @BuiltValueField(wireName: r'procurement_accounting_ref')
  String get procurementAccountingRef;

  @BuiltValueField(wireName: r'specialist_safety_ref')
  String get specialistSafetyRef;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetJourneyClassActivationRowDto._();

  factory AssetJourneyClassActivationRowDto([
    void updates(AssetJourneyClassActivationRowDtoBuilder b),
  ]) = _$AssetJourneyClassActivationRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyClassActivationRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyClassActivationRowDto> get serializer =>
      _$AssetJourneyClassActivationRowDtoSerializer();
}

class _$AssetJourneyClassActivationRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyClassActivationRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyClassActivationRowDto,
    _$AssetJourneyClassActivationRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyClassActivationRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyClassActivationRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'asset_category_id';
    yield serializers.serialize(
      object.assetCategoryId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'device_network';
    yield serializers.serialize(
      object.deviceNetwork,
      specifiedType: const FullType(String),
    );
    yield r'part_lead_time_days';
    yield serializers.serialize(
      object.partLeadTimeDays,
      specifiedType: const FullType(int),
    );
    yield r'maintenance_lead_time_days';
    yield serializers.serialize(
      object.maintenanceLeadTimeDays,
      specifiedType: const FullType(int),
    );
    yield r'power_environment';
    yield serializers.serialize(
      object.powerEnvironment,
      specifiedType: const FullType(String),
    );
    yield r'scanner_available';
    yield serializers.serialize(
      object.scannerAvailable,
      specifiedType: const FullType(bool),
    );
    yield r'local_unit';
    yield serializers.serialize(
      object.localUnit,
      specifiedType: const FullType(String),
    );
    yield r'local_currency';
    yield serializers.serialize(
      object.localCurrency,
      specifiedType: const FullType(String),
    );
    yield r'procurement_accounting_ref';
    yield serializers.serialize(
      object.procurementAccountingRef,
      specifiedType: const FullType(String),
    );
    yield r'specialist_safety_ref';
    yield serializers.serialize(
      object.specialistSafetyRef,
      specifiedType: const FullType(String),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyClassActivationRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetJourneyClassActivationRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'asset_category_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCategoryId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'device_network':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceNetwork = valueDes;
          break;
        case r'part_lead_time_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.partLeadTimeDays = valueDes;
          break;
        case r'maintenance_lead_time_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.maintenanceLeadTimeDays = valueDes;
          break;
        case r'power_environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.powerEnvironment = valueDes;
          break;
        case r'scanner_available':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.scannerAvailable = valueDes;
          break;
        case r'local_unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localUnit = valueDes;
          break;
        case r'local_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localCurrency = valueDes;
          break;
        case r'procurement_accounting_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.procurementAccountingRef = valueDes;
          break;
        case r'specialist_safety_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.specialistSafetyRef = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyClassActivationRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyClassActivationRowDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
