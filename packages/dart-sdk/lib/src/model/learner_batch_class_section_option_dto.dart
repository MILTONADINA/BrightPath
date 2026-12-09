//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_batch_class_section_option_dto.g.dart';

/// LearnerBatchClassSectionOptionDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [gradeLevelId]
/// * [academicYearId]
/// * [capacity]
@BuiltValue()
abstract class LearnerBatchClassSectionOptionDto
    implements
        Built<
          LearnerBatchClassSectionOptionDto,
          LearnerBatchClassSectionOptionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'grade_level_id')
  String? get gradeLevelId;

  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  LearnerBatchClassSectionOptionDto._();

  factory LearnerBatchClassSectionOptionDto([
    void updates(LearnerBatchClassSectionOptionDtoBuilder b),
  ]) = _$LearnerBatchClassSectionOptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerBatchClassSectionOptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerBatchClassSectionOptionDto> get serializer =>
      _$LearnerBatchClassSectionOptionDtoSerializer();
}

class _$LearnerBatchClassSectionOptionDtoSerializer
    implements PrimitiveSerializer<LearnerBatchClassSectionOptionDto> {
  @override
  final Iterable<Type> types = const [
    LearnerBatchClassSectionOptionDto,
    _$LearnerBatchClassSectionOptionDto,
  ];

  @override
  final String wireName = r'LearnerBatchClassSectionOptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerBatchClassSectionOptionDto object, {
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
    yield r'grade_level_id';
    yield object.gradeLevelId == null
        ? null
        : serializers.serialize(
            object.gradeLevelId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'academic_year_id';
    yield object.academicYearId == null
        ? null
        : serializers.serialize(
            object.academicYearId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'capacity';
    yield object.capacity == null
        ? null
        : serializers.serialize(
            object.capacity,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerBatchClassSectionOptionDto object, {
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
    required LearnerBatchClassSectionOptionDtoBuilder result,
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
        case r'grade_level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.gradeLevelId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.academicYearId = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerBatchClassSectionOptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerBatchClassSectionOptionDtoBuilder();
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
