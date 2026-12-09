//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grades_assessment_grade_row_dto.dart';
import 'package:brightpath_api/src/model/capped_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_assessment_grades_page_dto.g.dart';

/// GradesAssessmentGradesPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class GradesAssessmentGradesPageDto
    implements
        Built<
          GradesAssessmentGradesPageDto,
          GradesAssessmentGradesPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<GradesAssessmentGradeRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  CappedListMetaDto get meta;

  GradesAssessmentGradesPageDto._();

  factory GradesAssessmentGradesPageDto([
    void updates(GradesAssessmentGradesPageDtoBuilder b),
  ]) = _$GradesAssessmentGradesPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesAssessmentGradesPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesAssessmentGradesPageDto> get serializer =>
      _$GradesAssessmentGradesPageDtoSerializer();
}

class _$GradesAssessmentGradesPageDtoSerializer
    implements PrimitiveSerializer<GradesAssessmentGradesPageDto> {
  @override
  final Iterable<Type> types = const [
    GradesAssessmentGradesPageDto,
    _$GradesAssessmentGradesPageDto,
  ];

  @override
  final String wireName = r'GradesAssessmentGradesPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesAssessmentGradesPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(GradesAssessmentGradeRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CappedListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesAssessmentGradesPageDto object, {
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
    required GradesAssessmentGradesPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(GradesAssessmentGradeRowDto),
                    ]),
                  )
                  as BuiltList<GradesAssessmentGradeRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CappedListMetaDto),
                  )
                  as CappedListMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesAssessmentGradesPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesAssessmentGradesPageDtoBuilder();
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
