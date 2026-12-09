//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_question_author_view_dto.g.dart';

/// LmsQuizQuestionAuthorViewDto
///
/// Properties:
/// * [id]
/// * [quizId]
/// * [questionType]
/// * [versionNo]
/// * [position]
/// * [prompt]
/// * [points] - Exact decimal string
/// * [payload] - Type-specific JSON payload
/// * [accessibility] - Accessibility JSON
/// * [createdAt]
@BuiltValue()
abstract class LmsQuizQuestionAuthorViewDto
    implements
        Built<
          LmsQuizQuestionAuthorViewDto,
          LmsQuizQuestionAuthorViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'quiz_id')
  String get quizId;

  @BuiltValueField(wireName: r'question_type')
  String get questionType;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'position')
  int get position;

  @BuiltValueField(wireName: r'prompt')
  String get prompt;

  /// Exact decimal string
  @BuiltValueField(wireName: r'points')
  String get points;

  /// Type-specific JSON payload
  @BuiltValueField(wireName: r'payload')
  BuiltMap<String, JsonObject?> get payload;

  /// Accessibility JSON
  @BuiltValueField(wireName: r'accessibility')
  BuiltMap<String, JsonObject?> get accessibility;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsQuizQuestionAuthorViewDto._();

  factory LmsQuizQuestionAuthorViewDto([
    void updates(LmsQuizQuestionAuthorViewDtoBuilder b),
  ]) = _$LmsQuizQuestionAuthorViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizQuestionAuthorViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizQuestionAuthorViewDto> get serializer =>
      _$LmsQuizQuestionAuthorViewDtoSerializer();
}

class _$LmsQuizQuestionAuthorViewDtoSerializer
    implements PrimitiveSerializer<LmsQuizQuestionAuthorViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizQuestionAuthorViewDto,
    _$LmsQuizQuestionAuthorViewDto,
  ];

  @override
  final String wireName = r'LmsQuizQuestionAuthorViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizQuestionAuthorViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'quiz_id';
    yield serializers.serialize(
      object.quizId,
      specifiedType: const FullType(String),
    );
    yield r'question_type';
    yield serializers.serialize(
      object.questionType,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'position';
    yield serializers.serialize(
      object.position,
      specifiedType: const FullType(int),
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
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizQuestionAuthorViewDto object, {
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
    required LmsQuizQuestionAuthorViewDtoBuilder result,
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
        case r'quiz_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quizId = valueDes;
          break;
        case r'question_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.questionType = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'position':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.position = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizQuestionAuthorViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizQuestionAuthorViewDtoBuilder();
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
