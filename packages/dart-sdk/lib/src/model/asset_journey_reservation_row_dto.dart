//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_reservation_row_dto.g.dart';

/// AssetJourneyReservationRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [assetId]
/// * [baseCustodyVersion]
/// * [recipientId]
/// * [state]
/// * [stateVersion]
/// * [reservedBy]
/// * [approvedBy]
/// * [intentId]
/// * [requestDigest]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class AssetJourneyReservationRowDto
    implements
        Built<
          AssetJourneyReservationRowDto,
          AssetJourneyReservationRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'base_custody_version')
  int get baseCustodyVersion;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'state_version')
  int get stateVersion;

  @BuiltValueField(wireName: r'reserved_by')
  String get reservedBy;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  AssetJourneyReservationRowDto._();

  factory AssetJourneyReservationRowDto([
    void updates(AssetJourneyReservationRowDtoBuilder b),
  ]) = _$AssetJourneyReservationRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyReservationRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyReservationRowDto> get serializer =>
      _$AssetJourneyReservationRowDtoSerializer();
}

class _$AssetJourneyReservationRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyReservationRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyReservationRowDto,
    _$AssetJourneyReservationRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyReservationRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyReservationRowDto object, {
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
    yield r'base_custody_version';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(int),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'state_version';
    yield serializers.serialize(
      object.stateVersion,
      specifiedType: const FullType(int),
    );
    yield r'reserved_by';
    yield serializers.serialize(
      object.reservedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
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
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyReservationRowDto object, {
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
    required AssetJourneyReservationRowDtoBuilder result,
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
        case r'base_custody_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseCustodyVersion = valueDes;
          break;
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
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
        case r'state_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.stateVersion = valueDes;
          break;
        case r'reserved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservedBy = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyReservationRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyReservationRowDtoBuilder();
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
