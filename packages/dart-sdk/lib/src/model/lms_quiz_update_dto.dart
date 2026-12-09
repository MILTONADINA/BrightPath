//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_update_dto.g.dart';

/// LmsQuizUpdateDto
///
/// Properties:
/// * [expectedRowVersion]
/// * [title]
/// * [assessmentCategoryVersion]
@BuiltValue()
abstract class LmsQuizUpdateDto
    implements Built<LmsQuizUpdateDto, LmsQuizUpdateDtoBuilder> {
  @BuiltValueField(wireName: r'expected_row_version')
  num get expectedRowVersion;

  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'assessment_category_version')
  String? get assessmentCategoryVersion;

  LmsQuizUpdateDto._();

  factory LmsQuizUpdateDto([void updates(LmsQuizUpdateDtoBuilder b)]) =
      _$LmsQuizUpdateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizUpdateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizUpdateDto> get serializer =>
      _$LmsQuizUpdateDtoSerializer();
}

class _$LmsQuizUpdateDtoSerializer
    implements PrimitiveSerializer<LmsQuizUpdateDto> {
  @override
  final Iterable<Type> types = const [LmsQuizUpdateDto, _$LmsQuizUpdateDto];

  @override
  final String wireName = r'LmsQuizUpdateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizUpdateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_row_version';
    yield serializers.serialize(
      object.expectedRowVersion,
      specifiedType: const FullType(num),
    );
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.assessmentCategoryVersion != null) {
      yield r'assessment_category_version';
      yield serializers.serialize(
        object.assessmentCategoryVersion,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizUpdateDto object, {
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
    required LmsQuizUpdateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_row_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedRowVersion = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizUpdateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizUpdateDtoBuilder();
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
