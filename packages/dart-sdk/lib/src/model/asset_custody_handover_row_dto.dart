//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_custody_handover_row_dto.g.dart';

/// AssetCustodyHandoverRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [assetId]
/// * [intentId]
/// * [intentDigest]
/// * [baseCustodyVersion]
/// * [sourceOrganizationId]
/// * [destinationOrganizationId]
/// * [receiverRef]
/// * [reservationRef]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class AssetCustodyHandoverRowDto
    implements
        Built<AssetCustodyHandoverRowDto, AssetCustodyHandoverRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  @BuiltValueField(wireName: r'base_custody_version')
  int get baseCustodyVersion;

  @BuiltValueField(wireName: r'source_organization_id')
  String get sourceOrganizationId;

  @BuiltValueField(wireName: r'destination_organization_id')
  String get destinationOrganizationId;

  @BuiltValueField(wireName: r'receiver_ref')
  String? get receiverRef;

  @BuiltValueField(wireName: r'reservation_ref')
  String? get reservationRef;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetCustodyHandoverRowDto._();

  factory AssetCustodyHandoverRowDto([
    void updates(AssetCustodyHandoverRowDtoBuilder b),
  ]) = _$AssetCustodyHandoverRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetCustodyHandoverRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetCustodyHandoverRowDto> get serializer =>
      _$AssetCustodyHandoverRowDtoSerializer();
}

class _$AssetCustodyHandoverRowDtoSerializer
    implements PrimitiveSerializer<AssetCustodyHandoverRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetCustodyHandoverRowDto,
    _$AssetCustodyHandoverRowDto,
  ];

  @override
  final String wireName = r'AssetCustodyHandoverRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetCustodyHandoverRowDto object, {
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
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_digest';
    yield serializers.serialize(
      object.intentDigest,
      specifiedType: const FullType(String),
    );
    yield r'base_custody_version';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(int),
    );
    yield r'source_organization_id';
    yield serializers.serialize(
      object.sourceOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'destination_organization_id';
    yield serializers.serialize(
      object.destinationOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'receiver_ref';
    yield object.receiverRef == null
        ? null
        : serializers.serialize(
            object.receiverRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reservation_ref';
    yield object.reservationRef == null
        ? null
        : serializers.serialize(
            object.reservationRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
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
    AssetCustodyHandoverRowDto object, {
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
    required AssetCustodyHandoverRowDtoBuilder result,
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
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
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
        case r'intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentDigest = valueDes;
          break;
        case r'base_custody_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseCustodyVersion = valueDes;
          break;
        case r'source_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceOrganizationId = valueDes;
          break;
        case r'destination_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationOrganizationId = valueDes;
          break;
        case r'receiver_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.receiverRef = valueDes;
          break;
        case r'reservation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reservationRef = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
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
  AssetCustodyHandoverRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetCustodyHandoverRowDtoBuilder();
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
