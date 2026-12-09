//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_receipt_line_row_dto.g.dart';

/// AssetJourneyReceiptLineRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [receiptId]
/// * [lineKind]
/// * [quantity] - Exact decimal serialised as a JSON string
/// * [unit]
/// * [reason]
/// * [createdAt]
@BuiltValue()
abstract class AssetJourneyReceiptLineRowDto
    implements
        Built<
          AssetJourneyReceiptLineRowDto,
          AssetJourneyReceiptLineRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'line_kind')
  AssetJourneyReceiptLineRowDtoLineKindEnum get lineKind;
  // enum lineKindEnum {  ACCEPTED,  REFUSED,  ACCEPTED_EXCESS,  };

  /// Exact decimal serialised as a JSON string
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetJourneyReceiptLineRowDto._();

  factory AssetJourneyReceiptLineRowDto([
    void updates(AssetJourneyReceiptLineRowDtoBuilder b),
  ]) = _$AssetJourneyReceiptLineRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyReceiptLineRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyReceiptLineRowDto> get serializer =>
      _$AssetJourneyReceiptLineRowDtoSerializer();
}

class _$AssetJourneyReceiptLineRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyReceiptLineRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyReceiptLineRowDto,
    _$AssetJourneyReceiptLineRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyReceiptLineRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyReceiptLineRowDto object, {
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
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'line_kind';
    yield serializers.serialize(
      object.lineKind,
      specifiedType: const FullType(AssetJourneyReceiptLineRowDtoLineKindEnum),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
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
    AssetJourneyReceiptLineRowDto object, {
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
    required AssetJourneyReceiptLineRowDtoBuilder result,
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
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'line_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyReceiptLineRowDtoLineKindEnum,
                    ),
                  )
                  as AssetJourneyReceiptLineRowDtoLineKindEnum;
          result.lineKind = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quantity = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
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
  AssetJourneyReceiptLineRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyReceiptLineRowDtoBuilder();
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

class AssetJourneyReceiptLineRowDtoLineKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AssetJourneyReceiptLineRowDtoLineKindEnum ACCEPTED =
      _$assetJourneyReceiptLineRowDtoLineKindEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const AssetJourneyReceiptLineRowDtoLineKindEnum REFUSED =
      _$assetJourneyReceiptLineRowDtoLineKindEnum_REFUSED;
  @BuiltValueEnumConst(wireName: r'ACCEPTED_EXCESS')
  static const AssetJourneyReceiptLineRowDtoLineKindEnum ACCEPTED_EXCESS =
      _$assetJourneyReceiptLineRowDtoLineKindEnum_ACCEPTED_EXCESS;

  static Serializer<AssetJourneyReceiptLineRowDtoLineKindEnum> get serializer =>
      _$assetJourneyReceiptLineRowDtoLineKindEnumSerializer;

  const AssetJourneyReceiptLineRowDtoLineKindEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyReceiptLineRowDtoLineKindEnum> get values =>
      _$assetJourneyReceiptLineRowDtoLineKindEnumValues;
  static AssetJourneyReceiptLineRowDtoLineKindEnum valueOf(String name) =>
      _$assetJourneyReceiptLineRowDtoLineKindEnumValueOf(name);
}
