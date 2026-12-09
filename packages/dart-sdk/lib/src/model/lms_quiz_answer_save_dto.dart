//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_answer_save_dto.g.dart';

/// LmsQuizAnswerSaveDto
///
/// Properties:
/// * [intentId]
/// * [sequenceNo]
/// * [responseType]
/// * [response]
@BuiltValue()
abstract class LmsQuizAnswerSaveDto
    implements Built<LmsQuizAnswerSaveDto, LmsQuizAnswerSaveDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'sequence_no')
  num get sequenceNo;

  @BuiltValueField(wireName: r'response_type')
  LmsQuizAnswerSaveDtoResponseTypeEnum get responseType;
  // enum responseTypeEnum {  MULTIPLE_CHOICE,  TRUE_FALSE,  SHORT_ANSWER,  ESSAY,  MATCHING,  FILL_IN_THE_BLANK,  };

  @BuiltValueField(wireName: r'response')
  BuiltMap<String, JsonObject?> get response;

  LmsQuizAnswerSaveDto._();

  factory LmsQuizAnswerSaveDto([void updates(LmsQuizAnswerSaveDtoBuilder b)]) =
      _$LmsQuizAnswerSaveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizAnswerSaveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizAnswerSaveDto> get serializer =>
      _$LmsQuizAnswerSaveDtoSerializer();
}

class _$LmsQuizAnswerSaveDtoSerializer
    implements PrimitiveSerializer<LmsQuizAnswerSaveDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizAnswerSaveDto,
    _$LmsQuizAnswerSaveDto,
  ];

  @override
  final String wireName = r'LmsQuizAnswerSaveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizAnswerSaveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'sequence_no';
    yield serializers.serialize(
      object.sequenceNo,
      specifiedType: const FullType(num),
    );
    yield r'response_type';
    yield serializers.serialize(
      object.responseType,
      specifiedType: const FullType(LmsQuizAnswerSaveDtoResponseTypeEnum),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizAnswerSaveDto object, {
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
    required LmsQuizAnswerSaveDtoBuilder result,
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
        case r'sequence_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sequenceNo = valueDes;
          break;
        case r'response_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsQuizAnswerSaveDtoResponseTypeEnum,
                    ),
                  )
                  as LmsQuizAnswerSaveDtoResponseTypeEnum;
          result.responseType = valueDes;
          break;
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.response.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizAnswerSaveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizAnswerSaveDtoBuilder();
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

class LmsQuizAnswerSaveDtoResponseTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MULTIPLE_CHOICE')
  static const LmsQuizAnswerSaveDtoResponseTypeEnum MULTIPLE_CHOICE =
      _$lmsQuizAnswerSaveDtoResponseTypeEnum_MULTIPLE_CHOICE;
  @BuiltValueEnumConst(wireName: r'TRUE_FALSE')
  static const LmsQuizAnswerSaveDtoResponseTypeEnum TRUE_FALSE =
      _$lmsQuizAnswerSaveDtoResponseTypeEnum_TRUE_FALSE;
  @BuiltValueEnumConst(wireName: r'SHORT_ANSWER')
  static const LmsQuizAnswerSaveDtoResponseTypeEnum SHORT_ANSWER =
      _$lmsQuizAnswerSaveDtoResponseTypeEnum_SHORT_ANSWER;
  @BuiltValueEnumConst(wireName: r'ESSAY')
  static const LmsQuizAnswerSaveDtoResponseTypeEnum ESSAY =
      _$lmsQuizAnswerSaveDtoResponseTypeEnum_ESSAY;
  @BuiltValueEnumConst(wireName: r'MATCHING')
  static const LmsQuizAnswerSaveDtoResponseTypeEnum MATCHING =
      _$lmsQuizAnswerSaveDtoResponseTypeEnum_MATCHING;
  @BuiltValueEnumConst(wireName: r'FILL_IN_THE_BLANK')
  static const LmsQuizAnswerSaveDtoResponseTypeEnum FILL_IN_THE_BLANK =
      _$lmsQuizAnswerSaveDtoResponseTypeEnum_FILL_IN_THE_BLANK;

  static Serializer<LmsQuizAnswerSaveDtoResponseTypeEnum> get serializer =>
      _$lmsQuizAnswerSaveDtoResponseTypeEnumSerializer;

  const LmsQuizAnswerSaveDtoResponseTypeEnum._(String name) : super(name);

  static BuiltSet<LmsQuizAnswerSaveDtoResponseTypeEnum> get values =>
      _$lmsQuizAnswerSaveDtoResponseTypeEnumValues;
  static LmsQuizAnswerSaveDtoResponseTypeEnum valueOf(String name) =>
      _$lmsQuizAnswerSaveDtoResponseTypeEnumValueOf(name);
}
