//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_batch_operation_dto.g.dart';

/// CreateBatchOperationDto
///
/// Properties:
/// * [type]
/// * [records] - Records the batch operation will process
@BuiltValue()
abstract class CreateBatchOperationDto
    implements Built<CreateBatchOperationDto, CreateBatchOperationDtoBuilder> {
  @BuiltValueField(wireName: r'type')
  CreateBatchOperationDtoTypeEnum get type;
  // enum typeEnum {  enrollment,  promotion,  transfer,  withdrawal,  };

  /// Records the batch operation will process
  @BuiltValueField(wireName: r'records')
  BuiltList<JsonObject> get records;

  CreateBatchOperationDto._();

  factory CreateBatchOperationDto([
    void updates(CreateBatchOperationDtoBuilder b),
  ]) = _$CreateBatchOperationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateBatchOperationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateBatchOperationDto> get serializer =>
      _$CreateBatchOperationDtoSerializer();
}

class _$CreateBatchOperationDtoSerializer
    implements PrimitiveSerializer<CreateBatchOperationDto> {
  @override
  final Iterable<Type> types = const [
    CreateBatchOperationDto,
    _$CreateBatchOperationDto,
  ];

  @override
  final String wireName = r'CreateBatchOperationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateBatchOperationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(CreateBatchOperationDtoTypeEnum),
    );
    yield r'records';
    yield serializers.serialize(
      object.records,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateBatchOperationDto object, {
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
    required CreateBatchOperationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateBatchOperationDtoTypeEnum,
                    ),
                  )
                  as CreateBatchOperationDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'records':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.records.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateBatchOperationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateBatchOperationDtoBuilder();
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

class CreateBatchOperationDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'enrollment')
  static const CreateBatchOperationDtoTypeEnum enrollment =
      _$createBatchOperationDtoTypeEnum_enrollment;
  @BuiltValueEnumConst(wireName: r'promotion')
  static const CreateBatchOperationDtoTypeEnum promotion =
      _$createBatchOperationDtoTypeEnum_promotion;
  @BuiltValueEnumConst(wireName: r'transfer')
  static const CreateBatchOperationDtoTypeEnum transfer =
      _$createBatchOperationDtoTypeEnum_transfer;
  @BuiltValueEnumConst(wireName: r'withdrawal')
  static const CreateBatchOperationDtoTypeEnum withdrawal =
      _$createBatchOperationDtoTypeEnum_withdrawal;

  static Serializer<CreateBatchOperationDtoTypeEnum> get serializer =>
      _$createBatchOperationDtoTypeEnumSerializer;

  const CreateBatchOperationDtoTypeEnum._(String name) : super(name);

  static BuiltSet<CreateBatchOperationDtoTypeEnum> get values =>
      _$createBatchOperationDtoTypeEnumValues;
  static CreateBatchOperationDtoTypeEnum valueOf(String name) =>
      _$createBatchOperationDtoTypeEnumValueOf(name);
}
