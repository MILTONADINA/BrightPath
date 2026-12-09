//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_class_activation_dto.g.dart';

/// AssetJourneyClassActivationDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [assetCategoryId]
/// * [deviceNetwork]
/// * [partLeadTimeDays]
/// * [maintenanceLeadTimeDays]
/// * [powerEnvironment]
/// * [scannerAvailable]
/// * [localUnit]
/// * [localCurrency]
/// * [procurementAccountingRef]
/// * [specialistSafetyRef]
@BuiltValue()
abstract class AssetJourneyClassActivationDto
    implements
        Built<
          AssetJourneyClassActivationDto,
          AssetJourneyClassActivationDtoBuilder
        > {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'assetCategoryId')
  String get assetCategoryId;

  @BuiltValueField(wireName: r'deviceNetwork')
  String get deviceNetwork;

  @BuiltValueField(wireName: r'partLeadTimeDays')
  num get partLeadTimeDays;

  @BuiltValueField(wireName: r'maintenanceLeadTimeDays')
  num get maintenanceLeadTimeDays;

  @BuiltValueField(wireName: r'powerEnvironment')
  String get powerEnvironment;

  @BuiltValueField(wireName: r'scannerAvailable')
  bool get scannerAvailable;

  @BuiltValueField(wireName: r'localUnit')
  String get localUnit;

  @BuiltValueField(wireName: r'localCurrency')
  String get localCurrency;

  @BuiltValueField(wireName: r'procurementAccountingRef')
  String get procurementAccountingRef;

  @BuiltValueField(wireName: r'specialistSafetyRef')
  String get specialistSafetyRef;

  AssetJourneyClassActivationDto._();

  factory AssetJourneyClassActivationDto([
    void updates(AssetJourneyClassActivationDtoBuilder b),
  ]) = _$AssetJourneyClassActivationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyClassActivationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyClassActivationDto> get serializer =>
      _$AssetJourneyClassActivationDtoSerializer();
}

class _$AssetJourneyClassActivationDtoSerializer
    implements PrimitiveSerializer<AssetJourneyClassActivationDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyClassActivationDto,
    _$AssetJourneyClassActivationDto,
  ];

  @override
  final String wireName = r'AssetJourneyClassActivationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyClassActivationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'assetCategoryId';
    yield serializers.serialize(
      object.assetCategoryId,
      specifiedType: const FullType(String),
    );
    yield r'deviceNetwork';
    yield serializers.serialize(
      object.deviceNetwork,
      specifiedType: const FullType(String),
    );
    yield r'partLeadTimeDays';
    yield serializers.serialize(
      object.partLeadTimeDays,
      specifiedType: const FullType(num),
    );
    yield r'maintenanceLeadTimeDays';
    yield serializers.serialize(
      object.maintenanceLeadTimeDays,
      specifiedType: const FullType(num),
    );
    yield r'powerEnvironment';
    yield serializers.serialize(
      object.powerEnvironment,
      specifiedType: const FullType(String),
    );
    yield r'scannerAvailable';
    yield serializers.serialize(
      object.scannerAvailable,
      specifiedType: const FullType(bool),
    );
    yield r'localUnit';
    yield serializers.serialize(
      object.localUnit,
      specifiedType: const FullType(String),
    );
    yield r'localCurrency';
    yield serializers.serialize(
      object.localCurrency,
      specifiedType: const FullType(String),
    );
    yield r'procurementAccountingRef';
    yield serializers.serialize(
      object.procurementAccountingRef,
      specifiedType: const FullType(String),
    );
    yield r'specialistSafetyRef';
    yield serializers.serialize(
      object.specialistSafetyRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyClassActivationDto object, {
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
    required AssetJourneyClassActivationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'assetCategoryId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCategoryId = valueDes;
          break;
        case r'deviceNetwork':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceNetwork = valueDes;
          break;
        case r'partLeadTimeDays':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.partLeadTimeDays = valueDes;
          break;
        case r'maintenanceLeadTimeDays':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maintenanceLeadTimeDays = valueDes;
          break;
        case r'powerEnvironment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.powerEnvironment = valueDes;
          break;
        case r'scannerAvailable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.scannerAvailable = valueDes;
          break;
        case r'localUnit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localUnit = valueDes;
          break;
        case r'localCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localCurrency = valueDes;
          break;
        case r'procurementAccountingRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.procurementAccountingRef = valueDes;
          break;
        case r'specialistSafetyRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.specialistSafetyRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyClassActivationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyClassActivationDtoBuilder();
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
