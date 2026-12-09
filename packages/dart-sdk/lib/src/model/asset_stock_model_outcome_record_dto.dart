//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_outcome_record_dto.g.dart';

/// AssetStockModelOutcomeRecordDto
///
/// Properties:
/// * [id]
/// * [handoverId]
/// * [outcome]
/// * [reason]
/// * [createdBy]
/// * [createdAt]
/// * [replayed]
@BuiltValue()
abstract class AssetStockModelOutcomeRecordDto
    implements
        Built<
          AssetStockModelOutcomeRecordDto,
          AssetStockModelOutcomeRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'handover_id')
  String get handoverId;

  @BuiltValueField(wireName: r'outcome')
  AssetStockModelOutcomeRecordDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  REJECTED,  CANCELLED,  INDETERMINATE,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetStockModelOutcomeRecordDto._();

  factory AssetStockModelOutcomeRecordDto([
    void updates(AssetStockModelOutcomeRecordDtoBuilder b),
  ]) = _$AssetStockModelOutcomeRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelOutcomeRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelOutcomeRecordDto> get serializer =>
      _$AssetStockModelOutcomeRecordDtoSerializer();
}

class _$AssetStockModelOutcomeRecordDtoSerializer
    implements PrimitiveSerializer<AssetStockModelOutcomeRecordDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelOutcomeRecordDto,
    _$AssetStockModelOutcomeRecordDto,
  ];

  @override
  final String wireName = r'AssetStockModelOutcomeRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelOutcomeRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'handover_id';
    yield serializers.serialize(
      object.handoverId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(AssetStockModelOutcomeRecordDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelOutcomeRecordDto object, {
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
    required AssetStockModelOutcomeRecordDtoBuilder result,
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
        case r'handover_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handoverId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelOutcomeRecordDtoOutcomeEnum,
                    ),
                  )
                  as AssetStockModelOutcomeRecordDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdAt = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelOutcomeRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelOutcomeRecordDtoBuilder();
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

class AssetStockModelOutcomeRecordDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const AssetStockModelOutcomeRecordDtoOutcomeEnum REJECTED =
      _$assetStockModelOutcomeRecordDtoOutcomeEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'CANCELLED')
  static const AssetStockModelOutcomeRecordDtoOutcomeEnum CANCELLED =
      _$assetStockModelOutcomeRecordDtoOutcomeEnum_CANCELLED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const AssetStockModelOutcomeRecordDtoOutcomeEnum INDETERMINATE =
      _$assetStockModelOutcomeRecordDtoOutcomeEnum_INDETERMINATE;

  static Serializer<AssetStockModelOutcomeRecordDtoOutcomeEnum>
  get serializer => _$assetStockModelOutcomeRecordDtoOutcomeEnumSerializer;

  const AssetStockModelOutcomeRecordDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<AssetStockModelOutcomeRecordDtoOutcomeEnum> get values =>
      _$assetStockModelOutcomeRecordDtoOutcomeEnumValues;
  static AssetStockModelOutcomeRecordDtoOutcomeEnum valueOf(String name) =>
      _$assetStockModelOutcomeRecordDtoOutcomeEnumValueOf(name);
}
