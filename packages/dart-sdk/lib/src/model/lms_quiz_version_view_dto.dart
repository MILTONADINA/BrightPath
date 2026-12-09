//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_version_view_dto.g.dart';

/// LmsQuizVersionViewDto
///
/// Properties:
/// * [id]
/// * [quizId]
/// * [versionNo]
/// * [questionOrder] - Stored question order: { question_id, question_version } entries
/// * [createdAt]
@BuiltValue()
abstract class LmsQuizVersionViewDto
    implements Built<LmsQuizVersionViewDto, LmsQuizVersionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'quiz_id')
  String get quizId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  /// Stored question order: { question_id, question_version } entries
  @BuiltValueField(wireName: r'question_order')
  BuiltList<BuiltMap<String, JsonObject?>> get questionOrder;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsQuizVersionViewDto._();

  factory LmsQuizVersionViewDto([
    void updates(LmsQuizVersionViewDtoBuilder b),
  ]) = _$LmsQuizVersionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizVersionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizVersionViewDto> get serializer =>
      _$LmsQuizVersionViewDtoSerializer();
}

class _$LmsQuizVersionViewDtoSerializer
    implements PrimitiveSerializer<LmsQuizVersionViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizVersionViewDto,
    _$LmsQuizVersionViewDto,
  ];

  @override
  final String wireName = r'LmsQuizVersionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizVersionViewDto object, {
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
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'question_order';
    yield serializers.serialize(
      object.questionOrder,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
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
    LmsQuizVersionViewDto object, {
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
    required LmsQuizVersionViewDtoBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'question_order':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BuiltMap, [
                        FullType(String),
                        FullType.nullable(JsonObject),
                      ]),
                    ]),
                  )
                  as BuiltList<BuiltMap<String, JsonObject?>>;
          result.questionOrder.replace(valueDes);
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
  LmsQuizVersionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizVersionViewDtoBuilder();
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
