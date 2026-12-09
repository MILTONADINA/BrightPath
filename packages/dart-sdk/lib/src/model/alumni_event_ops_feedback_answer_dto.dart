//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_feedback_answer_dto.g.dart';

/// AlumniEventOpsFeedbackAnswerDto
///
/// Properties:
/// * [questionRef]
/// * [choiceRef]
@BuiltValue()
abstract class AlumniEventOpsFeedbackAnswerDto
    implements
        Built<
          AlumniEventOpsFeedbackAnswerDto,
          AlumniEventOpsFeedbackAnswerDtoBuilder
        > {
  @BuiltValueField(wireName: r'question_ref')
  String get questionRef;

  @BuiltValueField(wireName: r'choice_ref')
  String get choiceRef;

  AlumniEventOpsFeedbackAnswerDto._();

  factory AlumniEventOpsFeedbackAnswerDto([
    void updates(AlumniEventOpsFeedbackAnswerDtoBuilder b),
  ]) = _$AlumniEventOpsFeedbackAnswerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsFeedbackAnswerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsFeedbackAnswerDto> get serializer =>
      _$AlumniEventOpsFeedbackAnswerDtoSerializer();
}

class _$AlumniEventOpsFeedbackAnswerDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsFeedbackAnswerDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsFeedbackAnswerDto,
    _$AlumniEventOpsFeedbackAnswerDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsFeedbackAnswerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsFeedbackAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'question_ref';
    yield serializers.serialize(
      object.questionRef,
      specifiedType: const FullType(String),
    );
    yield r'choice_ref';
    yield serializers.serialize(
      object.choiceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsFeedbackAnswerDto object, {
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
    required AlumniEventOpsFeedbackAnswerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'question_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.questionRef = valueDes;
          break;
        case r'choice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.choiceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsFeedbackAnswerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsFeedbackAnswerDtoBuilder();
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
