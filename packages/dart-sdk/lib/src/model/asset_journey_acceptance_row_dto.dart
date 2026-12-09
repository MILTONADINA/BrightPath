//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_acceptance_row_dto.g.dart';

/// AssetJourneyAcceptanceRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [workOrderId]
/// * [assetId]
/// * [inspectorId]
/// * [safetyInspectionRef]
/// * [condition]
/// * [conditionVersion]
/// * [custodyVersion]
/// * [intentId]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class AssetJourneyAcceptanceRowDto
    implements
        Built<
          AssetJourneyAcceptanceRowDto,
          AssetJourneyAcceptanceRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'work_order_id')
  String get workOrderId;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'inspector_id')
  String get inspectorId;

  @BuiltValueField(wireName: r'safety_inspection_ref')
  String get safetyInspectionRef;

  @BuiltValueField(wireName: r'condition')
  String get condition;

  @BuiltValueField(wireName: r'condition_version')
  int get conditionVersion;

  @BuiltValueField(wireName: r'custody_version')
  int get custodyVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetJourneyAcceptanceRowDto._();

  factory AssetJourneyAcceptanceRowDto([
    void updates(AssetJourneyAcceptanceRowDtoBuilder b),
  ]) = _$AssetJourneyAcceptanceRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyAcceptanceRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyAcceptanceRowDto> get serializer =>
      _$AssetJourneyAcceptanceRowDtoSerializer();
}

class _$AssetJourneyAcceptanceRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyAcceptanceRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyAcceptanceRowDto,
    _$AssetJourneyAcceptanceRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyAcceptanceRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyAcceptanceRowDto object, {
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
    yield r'work_order_id';
    yield serializers.serialize(
      object.workOrderId,
      specifiedType: const FullType(String),
    );
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'inspector_id';
    yield serializers.serialize(
      object.inspectorId,
      specifiedType: const FullType(String),
    );
    yield r'safety_inspection_ref';
    yield serializers.serialize(
      object.safetyInspectionRef,
      specifiedType: const FullType(String),
    );
    yield r'condition';
    yield serializers.serialize(
      object.condition,
      specifiedType: const FullType(String),
    );
    yield r'condition_version';
    yield serializers.serialize(
      object.conditionVersion,
      specifiedType: const FullType(int),
    );
    yield r'custody_version';
    yield serializers.serialize(
      object.custodyVersion,
      specifiedType: const FullType(int),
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
    AssetJourneyAcceptanceRowDto object, {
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
    required AssetJourneyAcceptanceRowDtoBuilder result,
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
        case r'work_order_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.workOrderId = valueDes;
          break;
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'inspector_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inspectorId = valueDes;
          break;
        case r'safety_inspection_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safetyInspectionRef = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
          break;
        case r'condition_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.conditionVersion = valueDes;
          break;
        case r'custody_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.custodyVersion = valueDes;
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
  AssetJourneyAcceptanceRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyAcceptanceRowDtoBuilder();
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
