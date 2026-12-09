//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_outcomes_employment_cohort_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_outcomes_salary_state_dto.dart';
import 'package:brightpath_api/src/model/alumni_outcomes_disclosed_cell_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_employment_report_dto.g.dart';

/// AlumniOutcomesEmploymentReportDto
///
/// Properties:
/// * [cohort]
/// * [denominator]
/// * [coverage]
/// * [categories]
/// * [industries]
/// * [salary]
/// * [nonresponseIsUnemployment]
@BuiltValue()
abstract class AlumniOutcomesEmploymentReportDto
    implements
        Built<
          AlumniOutcomesEmploymentReportDto,
          AlumniOutcomesEmploymentReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'cohort')
  AlumniOutcomesEmploymentCohortDto get cohort;

  @BuiltValueField(wireName: r'denominator')
  num? get denominator;

  @BuiltValueField(wireName: r'coverage')
  AlumniOutcomesEmploymentReportDtoCoverageEnum get coverage;
  // enum coverageEnum {  PARTIAL,  COMPLETE_POPULATION,  SUPPRESSED,  };

  @BuiltValueField(wireName: r'categories')
  BuiltList<AlumniOutcomesDisclosedCellDto> get categories;

  @BuiltValueField(wireName: r'industries')
  BuiltList<AlumniOutcomesDisclosedCellDto> get industries;

  @BuiltValueField(wireName: r'salary')
  AlumniOutcomesSalaryStateDto get salary;

  @BuiltValueField(wireName: r'nonresponse_is_unemployment')
  bool get nonresponseIsUnemployment;

  AlumniOutcomesEmploymentReportDto._();

  factory AlumniOutcomesEmploymentReportDto([
    void updates(AlumniOutcomesEmploymentReportDtoBuilder b),
  ]) = _$AlumniOutcomesEmploymentReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesEmploymentReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesEmploymentReportDto> get serializer =>
      _$AlumniOutcomesEmploymentReportDtoSerializer();
}

class _$AlumniOutcomesEmploymentReportDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesEmploymentReportDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesEmploymentReportDto,
    _$AlumniOutcomesEmploymentReportDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesEmploymentReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesEmploymentReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort';
    yield serializers.serialize(
      object.cohort,
      specifiedType: const FullType(AlumniOutcomesEmploymentCohortDto),
    );
    yield r'denominator';
    yield object.denominator == null
        ? null
        : serializers.serialize(
            object.denominator,
            specifiedType: const FullType.nullable(num),
          );
    yield r'coverage';
    yield serializers.serialize(
      object.coverage,
      specifiedType: const FullType(
        AlumniOutcomesEmploymentReportDtoCoverageEnum,
      ),
    );
    yield r'categories';
    yield serializers.serialize(
      object.categories,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniOutcomesDisclosedCellDto),
      ]),
    );
    yield r'industries';
    yield serializers.serialize(
      object.industries,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniOutcomesDisclosedCellDto),
      ]),
    );
    yield r'salary';
    yield serializers.serialize(
      object.salary,
      specifiedType: const FullType(AlumniOutcomesSalaryStateDto),
    );
    yield r'nonresponse_is_unemployment';
    yield serializers.serialize(
      object.nonresponseIsUnemployment,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesEmploymentReportDto object, {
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
    required AlumniOutcomesEmploymentReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesEmploymentCohortDto,
                    ),
                  )
                  as AlumniOutcomesEmploymentCohortDto;
          result.cohort.replace(valueDes);
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.denominator = valueDes;
          break;
        case r'coverage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesEmploymentReportDtoCoverageEnum,
                    ),
                  )
                  as AlumniOutcomesEmploymentReportDtoCoverageEnum;
          result.coverage = valueDes;
          break;
        case r'categories':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniOutcomesDisclosedCellDto),
                    ]),
                  )
                  as BuiltList<AlumniOutcomesDisclosedCellDto>;
          result.categories.replace(valueDes);
          break;
        case r'industries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniOutcomesDisclosedCellDto),
                    ]),
                  )
                  as BuiltList<AlumniOutcomesDisclosedCellDto>;
          result.industries.replace(valueDes);
          break;
        case r'salary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AlumniOutcomesSalaryStateDto),
                  )
                  as AlumniOutcomesSalaryStateDto;
          result.salary.replace(valueDes);
          break;
        case r'nonresponse_is_unemployment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.nonresponseIsUnemployment = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesEmploymentReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesEmploymentReportDtoBuilder();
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

class AlumniOutcomesEmploymentReportDtoCoverageEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const AlumniOutcomesEmploymentReportDtoCoverageEnum PARTIAL =
      _$alumniOutcomesEmploymentReportDtoCoverageEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'COMPLETE_POPULATION')
  static const AlumniOutcomesEmploymentReportDtoCoverageEnum
  COMPLETE_POPULATION =
      _$alumniOutcomesEmploymentReportDtoCoverageEnum_COMPLETE_POPULATION;
  @BuiltValueEnumConst(wireName: r'SUPPRESSED')
  static const AlumniOutcomesEmploymentReportDtoCoverageEnum SUPPRESSED =
      _$alumniOutcomesEmploymentReportDtoCoverageEnum_SUPPRESSED;

  static Serializer<AlumniOutcomesEmploymentReportDtoCoverageEnum>
  get serializer => _$alumniOutcomesEmploymentReportDtoCoverageEnumSerializer;

  const AlumniOutcomesEmploymentReportDtoCoverageEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesEmploymentReportDtoCoverageEnum> get values =>
      _$alumniOutcomesEmploymentReportDtoCoverageEnumValues;
  static AlumniOutcomesEmploymentReportDtoCoverageEnum valueOf(String name) =>
      _$alumniOutcomesEmploymentReportDtoCoverageEnumValueOf(name);
}
