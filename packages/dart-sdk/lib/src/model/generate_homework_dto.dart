//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'generate_homework_dto.g.dart';

/// GenerateHomeworkDto
///
/// Properties:
/// * [subject] - Subject name
/// * [topic] - Topic name
/// * [gradeLevel] - Grade level
/// * [difficulty] - Difficulty level
/// * [questionCount] - Number of questions
@BuiltValue()
abstract class GenerateHomeworkDto
    implements Built<GenerateHomeworkDto, GenerateHomeworkDtoBuilder> {
  /// Subject name
  @BuiltValueField(wireName: r'subject')
  String get subject;

  /// Topic name
  @BuiltValueField(wireName: r'topic')
  String get topic;

  /// Grade level
  @BuiltValueField(wireName: r'gradeLevel')
  String get gradeLevel;

  /// Difficulty level
  @BuiltValueField(wireName: r'difficulty')
  GenerateHomeworkDtoDifficultyEnum get difficulty;
  // enum difficultyEnum {  easy,  medium,  hard,  };

  /// Number of questions
  @BuiltValueField(wireName: r'questionCount')
  num? get questionCount;

  GenerateHomeworkDto._();

  factory GenerateHomeworkDto([void updates(GenerateHomeworkDtoBuilder b)]) =
      _$GenerateHomeworkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GenerateHomeworkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GenerateHomeworkDto> get serializer =>
      _$GenerateHomeworkDtoSerializer();
}

class _$GenerateHomeworkDtoSerializer
    implements PrimitiveSerializer<GenerateHomeworkDto> {
  @override
  final Iterable<Type> types = const [
    GenerateHomeworkDto,
    _$GenerateHomeworkDto,
  ];

  @override
  final String wireName = r'GenerateHomeworkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GenerateHomeworkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'topic';
    yield serializers.serialize(
      object.topic,
      specifiedType: const FullType(String),
    );
    yield r'gradeLevel';
    yield serializers.serialize(
      object.gradeLevel,
      specifiedType: const FullType(String),
    );
    yield r'difficulty';
    yield serializers.serialize(
      object.difficulty,
      specifiedType: const FullType(GenerateHomeworkDtoDifficultyEnum),
    );
    if (object.questionCount != null) {
      yield r'questionCount';
      yield serializers.serialize(
        object.questionCount,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GenerateHomeworkDto object, {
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
    required GenerateHomeworkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'topic':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.topic = valueDes;
          break;
        case r'gradeLevel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevel = valueDes;
          break;
        case r'difficulty':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GenerateHomeworkDtoDifficultyEnum,
                    ),
                  )
                  as GenerateHomeworkDtoDifficultyEnum;
          result.difficulty = valueDes;
          break;
        case r'questionCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.questionCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GenerateHomeworkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GenerateHomeworkDtoBuilder();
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

class GenerateHomeworkDtoDifficultyEnum extends EnumClass {
  /// Difficulty level
  @BuiltValueEnumConst(wireName: r'easy')
  static const GenerateHomeworkDtoDifficultyEnum easy =
      _$generateHomeworkDtoDifficultyEnum_easy;

  /// Difficulty level
  @BuiltValueEnumConst(wireName: r'medium')
  static const GenerateHomeworkDtoDifficultyEnum medium =
      _$generateHomeworkDtoDifficultyEnum_medium;

  /// Difficulty level
  @BuiltValueEnumConst(wireName: r'hard')
  static const GenerateHomeworkDtoDifficultyEnum hard =
      _$generateHomeworkDtoDifficultyEnum_hard;

  static Serializer<GenerateHomeworkDtoDifficultyEnum> get serializer =>
      _$generateHomeworkDtoDifficultyEnumSerializer;

  const GenerateHomeworkDtoDifficultyEnum._(String name) : super(name);

  static BuiltSet<GenerateHomeworkDtoDifficultyEnum> get values =>
      _$generateHomeworkDtoDifficultyEnumValues;
  static GenerateHomeworkDtoDifficultyEnum valueOf(String name) =>
      _$generateHomeworkDtoDifficultyEnumValueOf(name);
}
