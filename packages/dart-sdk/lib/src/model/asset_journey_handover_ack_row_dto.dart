//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_handover_ack_row_dto.g.dart';

/// AssetJourneyHandoverAckRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [handoverId]
/// * [acknowledgedBy]
/// * [custodyVersion]
/// * [intentId]
/// * [acknowledgedAt]
@BuiltValue()
abstract class AssetJourneyHandoverAckRowDto
    implements
        Built<
          AssetJourneyHandoverAckRowDto,
          AssetJourneyHandoverAckRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'handover_id')
  String get handoverId;

  @BuiltValueField(wireName: r'acknowledged_by')
  String get acknowledgedBy;

  @BuiltValueField(wireName: r'custody_version')
  int get custodyVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'acknowledged_at')
  DateTime get acknowledgedAt;

  AssetJourneyHandoverAckRowDto._();

  factory AssetJourneyHandoverAckRowDto([
    void updates(AssetJourneyHandoverAckRowDtoBuilder b),
  ]) = _$AssetJourneyHandoverAckRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyHandoverAckRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyHandoverAckRowDto> get serializer =>
      _$AssetJourneyHandoverAckRowDtoSerializer();
}

class _$AssetJourneyHandoverAckRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyHandoverAckRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyHandoverAckRowDto,
    _$AssetJourneyHandoverAckRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyHandoverAckRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyHandoverAckRowDto object, {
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
    yield r'handover_id';
    yield serializers.serialize(
      object.handoverId,
      specifiedType: const FullType(String),
    );
    yield r'acknowledged_by';
    yield serializers.serialize(
      object.acknowledgedBy,
      specifiedType: const FullType(String),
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
    yield r'acknowledged_at';
    yield serializers.serialize(
      object.acknowledgedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyHandoverAckRowDto object, {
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
    required AssetJourneyHandoverAckRowDtoBuilder result,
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
        case r'handover_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handoverId = valueDes;
          break;
        case r'acknowledged_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.acknowledgedBy = valueDes;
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
        case r'acknowledged_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.acknowledgedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyHandoverAckRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyHandoverAckRowDtoBuilder();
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
