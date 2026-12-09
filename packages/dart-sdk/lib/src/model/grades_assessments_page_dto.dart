//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grades_assessment_row_dto.dart';
import 'package:brightpath_api/src/model/capped_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_assessments_page_dto.g.dart';

/// GradesAssessmentsPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class GradesAssessmentsPageDto
    implements
        Built<GradesAssessmentsPageDto, GradesAssessmentsPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<GradesAssessmentRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  CappedListMetaDto get meta;

  GradesAssessmentsPageDto._();

  factory GradesAssessmentsPageDto([
    void updates(GradesAssessmentsPageDtoBuilder b),
  ]) = _$GradesAssessmentsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesAssessmentsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesAssessmentsPageDto> get serializer =>
      _$GradesAssessmentsPageDtoSerializer();
}

class _$GradesAssessmentsPageDtoSerializer
    implements PrimitiveSerializer<GradesAssessmentsPageDto> {
  @override
  final Iterable<Type> types = const [
    GradesAssessmentsPageDto,
    _$GradesAssessmentsPageDto,
  ];

  @override
  final String wireName = r'GradesAssessmentsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesAssessmentsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(GradesAssessmentRowDto),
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
    GradesAssessmentsPageDto object, {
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
    required GradesAssessmentsPageDtoBuilder result,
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
                      FullType(GradesAssessmentRowDto),
                    ]),
                  )
                  as BuiltList<GradesAssessmentRowDto>;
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
  GradesAssessmentsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesAssessmentsPageDtoBuilder();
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
