//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_batch_academic_year_option_dto.dart';
import 'package:brightpath_api/src/model/learner_batch_class_section_option_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_batch_options_dto.g.dart';

/// LearnerBatchOptionsDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [academicYears]
/// * [classSections]
/// * [academicYearsTruncated]
/// * [classSectionsNextCursor]
@BuiltValue()
abstract class LearnerBatchOptionsDto
    implements Built<LearnerBatchOptionsDto, LearnerBatchOptionsDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  LearnerBatchOptionsDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'academic_years')
  BuiltList<LearnerBatchAcademicYearOptionDto> get academicYears;

  @BuiltValueField(wireName: r'class_sections')
  BuiltList<LearnerBatchClassSectionOptionDto> get classSections;

  @BuiltValueField(wireName: r'academic_years_truncated')
  bool get academicYearsTruncated;

  @BuiltValueField(wireName: r'class_sections_next_cursor')
  String? get classSectionsNextCursor;

  LearnerBatchOptionsDto._();

  factory LearnerBatchOptionsDto(
          [void updates(LearnerBatchOptionsDtoBuilder b)]) =
      _$LearnerBatchOptionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerBatchOptionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerBatchOptionsDto> get serializer =>
      _$LearnerBatchOptionsDtoSerializer();
}

class _$LearnerBatchOptionsDtoSerializer
    implements PrimitiveSerializer<LearnerBatchOptionsDto> {
  @override
  final Iterable<Type> types = const [
    LearnerBatchOptionsDto,
    _$LearnerBatchOptionsDto
  ];

  @override
  final String wireName = r'LearnerBatchOptionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerBatchOptionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LearnerBatchOptionsDtoPaginationEnum),
    );
    yield r'academic_years';
    yield serializers.serialize(
      object.academicYears,
      specifiedType: const FullType(
          BuiltList, [FullType(LearnerBatchAcademicYearOptionDto)]),
    );
    yield r'class_sections';
    yield serializers.serialize(
      object.classSections,
      specifiedType: const FullType(
          BuiltList, [FullType(LearnerBatchClassSectionOptionDto)]),
    );
    yield r'academic_years_truncated';
    yield serializers.serialize(
      object.academicYearsTruncated,
      specifiedType: const FullType(bool),
    );
    yield r'class_sections_next_cursor';
    yield object.classSectionsNextCursor == null
        ? null
        : serializers.serialize(
            object.classSectionsNextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerBatchOptionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LearnerBatchOptionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerBatchOptionsDtoPaginationEnum),
          ) as LearnerBatchOptionsDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'academic_years':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(LearnerBatchAcademicYearOptionDto)]),
          ) as BuiltList<LearnerBatchAcademicYearOptionDto>;
          result.academicYears.replace(valueDes);
          break;
        case r'class_sections':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(LearnerBatchClassSectionOptionDto)]),
          ) as BuiltList<LearnerBatchClassSectionOptionDto>;
          result.classSections.replace(valueDes);
          break;
        case r'academic_years_truncated':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.academicYearsTruncated = valueDes;
          break;
        case r'class_sections_next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.classSectionsNextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerBatchOptionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerBatchOptionsDtoBuilder();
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

class LearnerBatchOptionsDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LearnerBatchOptionsDtoPaginationEnum LIVE_KEYSET =
      _$learnerBatchOptionsDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LearnerBatchOptionsDtoPaginationEnum> get serializer =>
      _$learnerBatchOptionsDtoPaginationEnumSerializer;

  const LearnerBatchOptionsDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LearnerBatchOptionsDtoPaginationEnum> get values =>
      _$learnerBatchOptionsDtoPaginationEnumValues;
  static LearnerBatchOptionsDtoPaginationEnum valueOf(String name) =>
      _$learnerBatchOptionsDtoPaginationEnumValueOf(name);
}
