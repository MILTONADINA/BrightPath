//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/enrollment_grade_level_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollment_class_section_ref_dto.g.dart';

/// EnrollmentClassSectionRefDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [gradeLevels]
@BuiltValue()
abstract class EnrollmentClassSectionRefDto
    implements
        Built<
          EnrollmentClassSectionRefDto,
          EnrollmentClassSectionRefDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'grade_levels')
  EnrollmentGradeLevelRefDto? get gradeLevels;

  EnrollmentClassSectionRefDto._();

  factory EnrollmentClassSectionRefDto([
    void updates(EnrollmentClassSectionRefDtoBuilder b),
  ]) = _$EnrollmentClassSectionRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentClassSectionRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentClassSectionRefDto> get serializer =>
      _$EnrollmentClassSectionRefDtoSerializer();
}

class _$EnrollmentClassSectionRefDtoSerializer
    implements PrimitiveSerializer<EnrollmentClassSectionRefDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentClassSectionRefDto,
    _$EnrollmentClassSectionRefDto,
  ];

  @override
  final String wireName = r'EnrollmentClassSectionRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentClassSectionRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'grade_levels';
    yield object.gradeLevels == null
        ? null
        : serializers.serialize(
            object.gradeLevels,
            specifiedType: const FullType.nullable(EnrollmentGradeLevelRefDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollmentClassSectionRefDto object, {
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
    required EnrollmentClassSectionRefDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'grade_levels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      EnrollmentGradeLevelRefDto,
                    ),
                  )
                  as EnrollmentGradeLevelRefDto?;
          if (valueDes == null) continue;
          result.gradeLevels.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollmentClassSectionRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentClassSectionRefDtoBuilder();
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
