//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retention_step_dto.g.dart';

/// RetentionStepDto
///
/// Properties:
/// * [copy]
/// * [action]
/// * [itemId] - Evidence item the copy belongs to
@BuiltValue()
abstract class RetentionStepDto
    implements Built<RetentionStepDto, RetentionStepDtoBuilder> {
  @BuiltValueField(wireName: r'copy')
  RetentionStepDtoCopyEnum get copy;
  // enum copyEnum {  evidence,  projection,  export,  backup,  };

  @BuiltValueField(wireName: r'action')
  RetentionStepDtoActionEnum get action;
  // enum actionEnum {  purge,  retain,  seal,  };

  /// Evidence item the copy belongs to
  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  RetentionStepDto._();

  factory RetentionStepDto([void updates(RetentionStepDtoBuilder b)]) =
      _$RetentionStepDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetentionStepDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetentionStepDto> get serializer =>
      _$RetentionStepDtoSerializer();
}

class _$RetentionStepDtoSerializer
    implements PrimitiveSerializer<RetentionStepDto> {
  @override
  final Iterable<Type> types = const [RetentionStepDto, _$RetentionStepDto];

  @override
  final String wireName = r'RetentionStepDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetentionStepDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'copy';
    yield serializers.serialize(
      object.copy,
      specifiedType: const FullType(RetentionStepDtoCopyEnum),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(RetentionStepDtoActionEnum),
    );
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RetentionStepDto object, {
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
    required RetentionStepDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'copy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RetentionStepDtoCopyEnum),
                  )
                  as RetentionStepDtoCopyEnum;
          result.copy = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RetentionStepDtoActionEnum),
                  )
                  as RetentionStepDtoActionEnum;
          result.action = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RetentionStepDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetentionStepDtoBuilder();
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

class RetentionStepDtoCopyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'evidence')
  static const RetentionStepDtoCopyEnum evidence =
      _$retentionStepDtoCopyEnum_evidence;
  @BuiltValueEnumConst(wireName: r'projection')
  static const RetentionStepDtoCopyEnum projection =
      _$retentionStepDtoCopyEnum_projection;
  @BuiltValueEnumConst(wireName: r'export')
  static const RetentionStepDtoCopyEnum export_ =
      _$retentionStepDtoCopyEnum_export_;
  @BuiltValueEnumConst(wireName: r'backup')
  static const RetentionStepDtoCopyEnum backup =
      _$retentionStepDtoCopyEnum_backup;

  static Serializer<RetentionStepDtoCopyEnum> get serializer =>
      _$retentionStepDtoCopyEnumSerializer;

  const RetentionStepDtoCopyEnum._(String name) : super(name);

  static BuiltSet<RetentionStepDtoCopyEnum> get values =>
      _$retentionStepDtoCopyEnumValues;
  static RetentionStepDtoCopyEnum valueOf(String name) =>
      _$retentionStepDtoCopyEnumValueOf(name);
}

class RetentionStepDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'purge')
  static const RetentionStepDtoActionEnum purge =
      _$retentionStepDtoActionEnum_purge;
  @BuiltValueEnumConst(wireName: r'retain')
  static const RetentionStepDtoActionEnum retain =
      _$retentionStepDtoActionEnum_retain;
  @BuiltValueEnumConst(wireName: r'seal')
  static const RetentionStepDtoActionEnum seal =
      _$retentionStepDtoActionEnum_seal;

  static Serializer<RetentionStepDtoActionEnum> get serializer =>
      _$retentionStepDtoActionEnumSerializer;

  const RetentionStepDtoActionEnum._(String name) : super(name);

  static BuiltSet<RetentionStepDtoActionEnum> get values =>
      _$retentionStepDtoActionEnumValues;
  static RetentionStepDtoActionEnum valueOf(String name) =>
      _$retentionStepDtoActionEnumValueOf(name);
}
