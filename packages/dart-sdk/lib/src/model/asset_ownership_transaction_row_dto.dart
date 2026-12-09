//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_ownership_transaction_row_dto.g.dart';

/// AssetOwnershipTransactionRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [requestId]
/// * [assetId]
/// * [intentId]
/// * [fromOrganizationId]
/// * [toOrganizationId]
/// * [requestedBy]
/// * [approvedBy]
/// * [approvedAt]
@BuiltValue()
abstract class AssetOwnershipTransactionRowDto
    implements
        Built<
          AssetOwnershipTransactionRowDto,
          AssetOwnershipTransactionRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'from_organization_id')
  String get fromOrganizationId;

  @BuiltValueField(wireName: r'to_organization_id')
  String get toOrganizationId;

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'approved_by')
  String get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime get approvedAt;

  AssetOwnershipTransactionRowDto._();

  factory AssetOwnershipTransactionRowDto([
    void updates(AssetOwnershipTransactionRowDtoBuilder b),
  ]) = _$AssetOwnershipTransactionRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetOwnershipTransactionRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetOwnershipTransactionRowDto> get serializer =>
      _$AssetOwnershipTransactionRowDtoSerializer();
}

class _$AssetOwnershipTransactionRowDtoSerializer
    implements PrimitiveSerializer<AssetOwnershipTransactionRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetOwnershipTransactionRowDto,
    _$AssetOwnershipTransactionRowDto,
  ];

  @override
  final String wireName = r'AssetOwnershipTransactionRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetOwnershipTransactionRowDto object, {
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
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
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
    yield r'from_organization_id';
    yield serializers.serialize(
      object.fromOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'to_organization_id';
    yield serializers.serialize(
      object.toOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield serializers.serialize(
      object.approvedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_at';
    yield serializers.serialize(
      object.approvedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetOwnershipTransactionRowDto object, {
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
    required AssetOwnershipTransactionRowDtoBuilder result,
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
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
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
        case r'from_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromOrganizationId = valueDes;
          break;
        case r'to_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toOrganizationId = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedBy = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.approvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetOwnershipTransactionRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetOwnershipTransactionRowDtoBuilder();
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
