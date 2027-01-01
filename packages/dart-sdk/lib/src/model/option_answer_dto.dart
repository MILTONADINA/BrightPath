//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'option_answer_dto.g.dart';

/// OptionAnswerDto
///
/// Properties:
/// * [id]
@BuiltValue()
abstract class OptionAnswerDto
    implements Built<OptionAnswerDto, OptionAnswerDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  OptionAnswerDto._();

  factory OptionAnswerDto([void updates(OptionAnswerDtoBuilder b)]) =
      _$OptionAnswerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OptionAnswerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OptionAnswerDto> get serializer =>
      _$OptionAnswerDtoSerializer();
}

class _$OptionAnswerDtoSerializer
    implements PrimitiveSerializer<OptionAnswerDto> {
  @override
  final Iterable<Type> types = const [OptionAnswerDto, _$OptionAnswerDto];

  @override
  final String wireName = r'OptionAnswerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OptionAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OptionAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required OptionAnswerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OptionAnswerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OptionAnswerDtoBuilder();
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
