//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_key_read_view_dto.g.dart';

/// LmsQuizKeyReadViewDto
///
/// Properties:
/// * [questionId]
/// * [versionNo]
/// * [keyPayload] - Protected answer-key JSON
/// * [rubricRef]
/// * [purpose] - The stated, audited purpose
@BuiltValue()
abstract class LmsQuizKeyReadViewDto
    implements Built<LmsQuizKeyReadViewDto, LmsQuizKeyReadViewDtoBuilder> {
  @BuiltValueField(wireName: r'question_id')
  String get questionId;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  /// Protected answer-key JSON
  @BuiltValueField(wireName: r'key_payload')
  BuiltMap<String, JsonObject?> get keyPayload;

  @BuiltValueField(wireName: r'rubric_ref')
  String? get rubricRef;

  /// The stated, audited purpose
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  LmsQuizKeyReadViewDto._();

  factory LmsQuizKeyReadViewDto([
    void updates(LmsQuizKeyReadViewDtoBuilder b),
  ]) = _$LmsQuizKeyReadViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizKeyReadViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizKeyReadViewDto> get serializer =>
      _$LmsQuizKeyReadViewDtoSerializer();
}

class _$LmsQuizKeyReadViewDtoSerializer
    implements PrimitiveSerializer<LmsQuizKeyReadViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizKeyReadViewDto,
    _$LmsQuizKeyReadViewDto,
  ];

  @override
  final String wireName = r'LmsQuizKeyReadViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizKeyReadViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'question_id';
    yield serializers.serialize(
      object.questionId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'key_payload';
    yield serializers.serialize(
      object.keyPayload,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'rubric_ref';
    yield object.rubricRef == null
        ? null
        : serializers.serialize(
            object.rubricRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizKeyReadViewDto object, {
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
    required LmsQuizKeyReadViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'question_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.questionId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'key_payload':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.keyPayload.replace(valueDes);
          break;
        case r'rubric_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.rubricRef = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizKeyReadViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizKeyReadViewDtoBuilder();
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
