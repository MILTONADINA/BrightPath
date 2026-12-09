//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_question_create_dto.g.dart';

/// LmsQuizQuestionCreateDto
///
/// Properties:
/// * [intentId]
/// * [questionType]
/// * [prompt] - Stored as inert text.
/// * [points] - Exact decimal string.
/// * [payload] - Typed payload, schema v1.
/// * [accessibility] - text_alternative + locales.
/// * [explanation] - Stored in the explanation partition.
@BuiltValue()
abstract class LmsQuizQuestionCreateDto
    implements
        Built<LmsQuizQuestionCreateDto, LmsQuizQuestionCreateDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'question_type')
  LmsQuizQuestionCreateDtoQuestionTypeEnum get questionType;
  // enum questionTypeEnum {  MULTIPLE_CHOICE,  TRUE_FALSE,  SHORT_ANSWER,  ESSAY,  MATCHING,  FILL_IN_THE_BLANK,  };

  /// Stored as inert text.
  @BuiltValueField(wireName: r'prompt')
  String get prompt;

  /// Exact decimal string.
  @BuiltValueField(wireName: r'points')
  String get points;

  /// Typed payload, schema v1.
  @BuiltValueField(wireName: r'payload')
  BuiltMap<String, JsonObject?> get payload;

  /// text_alternative + locales.
  @BuiltValueField(wireName: r'accessibility')
  BuiltMap<String, JsonObject?> get accessibility;

  /// Stored in the explanation partition.
  @BuiltValueField(wireName: r'explanation')
  String? get explanation;

  LmsQuizQuestionCreateDto._();

  factory LmsQuizQuestionCreateDto([
    void updates(LmsQuizQuestionCreateDtoBuilder b),
  ]) = _$LmsQuizQuestionCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizQuestionCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizQuestionCreateDto> get serializer =>
      _$LmsQuizQuestionCreateDtoSerializer();
}

class _$LmsQuizQuestionCreateDtoSerializer
    implements PrimitiveSerializer<LmsQuizQuestionCreateDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizQuestionCreateDto,
    _$LmsQuizQuestionCreateDto,
  ];

  @override
  final String wireName = r'LmsQuizQuestionCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizQuestionCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'question_type';
    yield serializers.serialize(
      object.questionType,
      specifiedType: const FullType(LmsQuizQuestionCreateDtoQuestionTypeEnum),
    );
    yield r'prompt';
    yield serializers.serialize(
      object.prompt,
      specifiedType: const FullType(String),
    );
    yield r'points';
    yield serializers.serialize(
      object.points,
      specifiedType: const FullType(String),
    );
    yield r'payload';
    yield serializers.serialize(
      object.payload,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'accessibility';
    yield serializers.serialize(
      object.accessibility,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    if (object.explanation != null) {
      yield r'explanation';
      yield serializers.serialize(
        object.explanation,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizQuestionCreateDto object, {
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
    required LmsQuizQuestionCreateDtoBuilder result,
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
        case r'question_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsQuizQuestionCreateDtoQuestionTypeEnum,
                    ),
                  )
                  as LmsQuizQuestionCreateDtoQuestionTypeEnum;
          result.questionType = valueDes;
          break;
        case r'prompt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prompt = valueDes;
          break;
        case r'points':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.points = valueDes;
          break;
        case r'payload':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.payload.replace(valueDes);
          break;
        case r'accessibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.accessibility.replace(valueDes);
          break;
        case r'explanation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.explanation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizQuestionCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizQuestionCreateDtoBuilder();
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

class LmsQuizQuestionCreateDtoQuestionTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MULTIPLE_CHOICE')
  static const LmsQuizQuestionCreateDtoQuestionTypeEnum MULTIPLE_CHOICE =
      _$lmsQuizQuestionCreateDtoQuestionTypeEnum_MULTIPLE_CHOICE;
  @BuiltValueEnumConst(wireName: r'TRUE_FALSE')
  static const LmsQuizQuestionCreateDtoQuestionTypeEnum TRUE_FALSE =
      _$lmsQuizQuestionCreateDtoQuestionTypeEnum_TRUE_FALSE;
  @BuiltValueEnumConst(wireName: r'SHORT_ANSWER')
  static const LmsQuizQuestionCreateDtoQuestionTypeEnum SHORT_ANSWER =
      _$lmsQuizQuestionCreateDtoQuestionTypeEnum_SHORT_ANSWER;
  @BuiltValueEnumConst(wireName: r'ESSAY')
  static const LmsQuizQuestionCreateDtoQuestionTypeEnum ESSAY =
      _$lmsQuizQuestionCreateDtoQuestionTypeEnum_ESSAY;
  @BuiltValueEnumConst(wireName: r'MATCHING')
  static const LmsQuizQuestionCreateDtoQuestionTypeEnum MATCHING =
      _$lmsQuizQuestionCreateDtoQuestionTypeEnum_MATCHING;
  @BuiltValueEnumConst(wireName: r'FILL_IN_THE_BLANK')
  static const LmsQuizQuestionCreateDtoQuestionTypeEnum FILL_IN_THE_BLANK =
      _$lmsQuizQuestionCreateDtoQuestionTypeEnum_FILL_IN_THE_BLANK;

  static Serializer<LmsQuizQuestionCreateDtoQuestionTypeEnum> get serializer =>
      _$lmsQuizQuestionCreateDtoQuestionTypeEnumSerializer;

  const LmsQuizQuestionCreateDtoQuestionTypeEnum._(String name) : super(name);

  static BuiltSet<LmsQuizQuestionCreateDtoQuestionTypeEnum> get values =>
      _$lmsQuizQuestionCreateDtoQuestionTypeEnumValues;
  static LmsQuizQuestionCreateDtoQuestionTypeEnum valueOf(String name) =>
      _$lmsQuizQuestionCreateDtoQuestionTypeEnumValueOf(name);
}
