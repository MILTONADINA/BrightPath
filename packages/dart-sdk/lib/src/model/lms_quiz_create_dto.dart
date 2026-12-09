//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_create_dto.g.dart';

/// LmsQuizCreateDto
///
/// Properties:
/// * [intentId] - Durable intent id (idempotent replay key).
/// * [title]
/// * [assessmentCategoryVersion] - Versioned assessment category reference.
/// * [offeringId] - Tertiary offering anchor.
/// * [classId] - K-12 class (with subject_id).
/// * [subjectId] - K-12 subject (with class_id).
@BuiltValue()
abstract class LmsQuizCreateDto
    implements Built<LmsQuizCreateDto, LmsQuizCreateDtoBuilder> {
  /// Durable intent id (idempotent replay key).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'title')
  String get title;

  /// Versioned assessment category reference.
  @BuiltValueField(wireName: r'assessment_category_version')
  String get assessmentCategoryVersion;

  /// Tertiary offering anchor.
  @BuiltValueField(wireName: r'offering_id')
  String? get offeringId;

  /// K-12 class (with subject_id).
  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  /// K-12 subject (with class_id).
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  LmsQuizCreateDto._();

  factory LmsQuizCreateDto([void updates(LmsQuizCreateDtoBuilder b)]) =
      _$LmsQuizCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizCreateDto> get serializer =>
      _$LmsQuizCreateDtoSerializer();
}

class _$LmsQuizCreateDtoSerializer
    implements PrimitiveSerializer<LmsQuizCreateDto> {
  @override
  final Iterable<Type> types = const [LmsQuizCreateDto, _$LmsQuizCreateDto];

  @override
  final String wireName = r'LmsQuizCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'assessment_category_version';
    yield serializers.serialize(
      object.assessmentCategoryVersion,
      specifiedType: const FullType(String),
    );
    if (object.offeringId != null) {
      yield r'offering_id';
      yield serializers.serialize(
        object.offeringId,
        specifiedType: const FullType(String),
      );
    }
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType(String),
      );
    }
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizCreateDto object, {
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
    required LmsQuizCreateDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'assessment_category_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentCategoryVersion = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizCreateDtoBuilder();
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
