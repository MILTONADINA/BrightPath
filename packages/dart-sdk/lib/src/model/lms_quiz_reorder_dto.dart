//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_reorder_dto.g.dart';

/// LmsQuizReorderDto
///
/// Properties:
/// * [intentId]
/// * [questionIds]
@BuiltValue()
abstract class LmsQuizReorderDto
    implements Built<LmsQuizReorderDto, LmsQuizReorderDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'question_ids')
  BuiltList<String> get questionIds;

  LmsQuizReorderDto._();

  factory LmsQuizReorderDto([void updates(LmsQuizReorderDtoBuilder b)]) =
      _$LmsQuizReorderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizReorderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizReorderDto> get serializer =>
      _$LmsQuizReorderDtoSerializer();
}

class _$LmsQuizReorderDtoSerializer
    implements PrimitiveSerializer<LmsQuizReorderDto> {
  @override
  final Iterable<Type> types = const [LmsQuizReorderDto, _$LmsQuizReorderDto];

  @override
  final String wireName = r'LmsQuizReorderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizReorderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'question_ids';
    yield serializers.serialize(
      object.questionIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizReorderDto object, {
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
    required LmsQuizReorderDtoBuilder result,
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
        case r'question_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.questionIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizReorderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizReorderDtoBuilder();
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
