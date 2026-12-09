//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_store_transaction_dto.g.dart';

/// CreateStoreTransactionDto
///
/// Properties:
/// * [intentId] - Client operation id (one movement per intent)
/// * [itemId] - Store item ID
/// * [type] - Transaction type
/// * [quantity] - Quantity moved
/// * [reason] - Reason
/// * [reference] - Reference
@BuiltValue()
abstract class CreateStoreTransactionDto
    implements
        Built<CreateStoreTransactionDto, CreateStoreTransactionDtoBuilder> {
  /// Client operation id (one movement per intent)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Store item ID
  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  /// Transaction type
  @BuiltValueField(wireName: r'type')
  CreateStoreTransactionDtoTypeEnum get type;
  // enum typeEnum {  stock_in,  stock_out,  };

  /// Quantity moved
  @BuiltValueField(wireName: r'quantity')
  num get quantity;

  /// Reason
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Reference
  @BuiltValueField(wireName: r'reference')
  String? get reference;

  CreateStoreTransactionDto._();

  factory CreateStoreTransactionDto([
    void updates(CreateStoreTransactionDtoBuilder b),
  ]) = _$CreateStoreTransactionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateStoreTransactionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateStoreTransactionDto> get serializer =>
      _$CreateStoreTransactionDtoSerializer();
}

class _$CreateStoreTransactionDtoSerializer
    implements PrimitiveSerializer<CreateStoreTransactionDto> {
  @override
  final Iterable<Type> types = const [
    CreateStoreTransactionDto,
    _$CreateStoreTransactionDto,
  ];

  @override
  final String wireName = r'CreateStoreTransactionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateStoreTransactionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(CreateStoreTransactionDtoTypeEnum),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(num),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.reference != null) {
      yield r'reference';
      yield serializers.serialize(
        object.reference,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateStoreTransactionDto object, {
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
    required CreateStoreTransactionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemId = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateStoreTransactionDtoTypeEnum,
                    ),
                  )
                  as CreateStoreTransactionDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.quantity = valueDes;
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
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateStoreTransactionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateStoreTransactionDtoBuilder();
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

class CreateStoreTransactionDtoTypeEnum extends EnumClass {
  /// Transaction type
  @BuiltValueEnumConst(wireName: r'stock_in')
  static const CreateStoreTransactionDtoTypeEnum stockIn =
      _$createStoreTransactionDtoTypeEnum_stockIn;

  /// Transaction type
  @BuiltValueEnumConst(wireName: r'stock_out')
  static const CreateStoreTransactionDtoTypeEnum stockOut =
      _$createStoreTransactionDtoTypeEnum_stockOut;

  static Serializer<CreateStoreTransactionDtoTypeEnum> get serializer =>
      _$createStoreTransactionDtoTypeEnumSerializer;

  const CreateStoreTransactionDtoTypeEnum._(String name) : super(name);

  static BuiltSet<CreateStoreTransactionDtoTypeEnum> get values =>
      _$createStoreTransactionDtoTypeEnumValues;
  static CreateStoreTransactionDtoTypeEnum valueOf(String name) =>
      _$createStoreTransactionDtoTypeEnumValueOf(name);
}
