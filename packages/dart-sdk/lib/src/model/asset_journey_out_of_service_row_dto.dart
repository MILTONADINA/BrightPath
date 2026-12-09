//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_out_of_service_row_dto.g.dart';

/// AssetJourneyOutOfServiceRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [assetId]
/// * [faultId]
/// * [state]
/// * [releasedByAcceptanceId]
/// * [releasedAt]
/// * [createdAt]
@BuiltValue()
abstract class AssetJourneyOutOfServiceRowDto
    implements
        Built<
          AssetJourneyOutOfServiceRowDto,
          AssetJourneyOutOfServiceRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'fault_id')
  String get faultId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'released_by_acceptance_id')
  String? get releasedByAcceptanceId;

  @BuiltValueField(wireName: r'released_at')
  DateTime? get releasedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetJourneyOutOfServiceRowDto._();

  factory AssetJourneyOutOfServiceRowDto([
    void updates(AssetJourneyOutOfServiceRowDtoBuilder b),
  ]) = _$AssetJourneyOutOfServiceRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyOutOfServiceRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyOutOfServiceRowDto> get serializer =>
      _$AssetJourneyOutOfServiceRowDtoSerializer();
}

class _$AssetJourneyOutOfServiceRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyOutOfServiceRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyOutOfServiceRowDto,
    _$AssetJourneyOutOfServiceRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyOutOfServiceRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyOutOfServiceRowDto object, {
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
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'fault_id';
    yield serializers.serialize(
      object.faultId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'released_by_acceptance_id';
    yield object.releasedByAcceptanceId == null
        ? null
        : serializers.serialize(
            object.releasedByAcceptanceId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'released_at';
    yield object.releasedAt == null
        ? null
        : serializers.serialize(
            object.releasedAt,
            specifiedType: const FullType.nullable(DateTime),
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
    AssetJourneyOutOfServiceRowDto object, {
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
    required AssetJourneyOutOfServiceRowDtoBuilder result,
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
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'fault_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.faultId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'released_by_acceptance_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.releasedByAcceptanceId = valueDes;
          break;
        case r'released_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.releasedAt = valueDes;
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
  AssetJourneyOutOfServiceRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyOutOfServiceRowDtoBuilder();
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
