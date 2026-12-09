//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundaries_attendance_period_dto.dart';
import 'package:brightpath_api/src/model/record_boundaries_attendance_policy_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_attendance_projection_dto.g.dart';

/// RecordBoundariesAttendanceProjectionDto
///
/// Properties:
/// * [present]
/// * [absent]
/// * [late_]
/// * [excused]
/// * [total] - Counted (marked) learner-session marks
/// * [numerator] - PRESENT marks
/// * [denominator] - Marked learner-session marks; UNMARKED excluded
/// * [exclusions] - UNMARKED marks, excluded and never absence
/// * [exclusionBasis]
/// * [attendanceRate] - Legacy numeric rate; read labelledRate instead
/// * [labelledRate] - Null without a denominator or bound policy
/// * [rateState]
/// * [rateBasis]
/// * [period]
/// * [timezone] - Tenant IANA timezone of the local dates
/// * [policyVersion]
/// * [policyState]
/// * [completeness]
/// * [incompleteReasons]
/// * [sessionAggregation]
/// * [unmarkedTreatment]
/// * [excusedTreatment]
/// * [excusedAppliedBasis]
/// * [weightedCredit]
/// * [accommodation]
/// * [decisionUse] - No truancy, conduct, risk or progression decision is derived
@BuiltValue()
abstract class RecordBoundariesAttendanceProjectionDto
    implements
        Built<
          RecordBoundariesAttendanceProjectionDto,
          RecordBoundariesAttendanceProjectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'present')
  num get present;

  @BuiltValueField(wireName: r'absent')
  num get absent;

  @BuiltValueField(wireName: r'late')
  num get late_;

  @BuiltValueField(wireName: r'excused')
  num get excused;

  /// Counted (marked) learner-session marks
  @BuiltValueField(wireName: r'total')
  num get total;

  /// PRESENT marks
  @BuiltValueField(wireName: r'numerator')
  num get numerator;

  /// Marked learner-session marks; UNMARKED excluded
  @BuiltValueField(wireName: r'denominator')
  num get denominator;

  /// UNMARKED marks, excluded and never absence
  @BuiltValueField(wireName: r'exclusions')
  num get exclusions;

  @BuiltValueField(wireName: r'exclusionBasis')
  RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum get exclusionBasis;
  // enum exclusionBasisEnum {  UNMARKED,  };

  /// Legacy numeric rate; read labelledRate instead
  @BuiltValueField(wireName: r'attendanceRate')
  num get attendanceRate;

  /// Null without a denominator or bound policy
  @BuiltValueField(wireName: r'labelledRate')
  num? get labelledRate;

  @BuiltValueField(wireName: r'rateState')
  RecordBoundariesAttendanceProjectionDtoRateStateEnum get rateState;
  // enum rateStateEnum {  COMPUTED,  NO_MARKED_ENTRIES,  POLICY_UNPUBLISHED,  };

  @BuiltValueField(wireName: r'rateBasis')
  RecordBoundariesAttendanceProjectionDtoRateBasisEnum get rateBasis;
  // enum rateBasisEnum {  PRESENT_OVER_COUNTED_MARKS,  };

  @BuiltValueField(wireName: r'period')
  RecordBoundariesAttendancePeriodDto get period;

  /// Tenant IANA timezone of the local dates
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'policyVersion')
  RecordBoundariesAttendancePolicyVersionDto? get policyVersion;

  @BuiltValueField(wireName: r'policyState')
  RecordBoundariesAttendanceProjectionDtoPolicyStateEnum get policyState;
  // enum policyStateEnum {  BOUND,  POLICY_UNPUBLISHED,  POLICY_SCOPE_UNRESOLVED,  };

  @BuiltValueField(wireName: r'completeness')
  RecordBoundariesAttendanceProjectionDtoCompletenessEnum get completeness;
  // enum completenessEnum {  COMPLETE,  INCOMPLETE,  };

  @BuiltValueField(wireName: r'incompleteReasons')
  BuiltList<String> get incompleteReasons;

  @BuiltValueField(wireName: r'sessionAggregation')
  RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum
  get sessionAggregation;
  // enum sessionAggregationEnum {  PER_LEARNER_SESSION_MARK,  };

  @BuiltValueField(wireName: r'unmarkedTreatment')
  RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum
  get unmarkedTreatment;
  // enum unmarkedTreatmentEnum {  EXCLUDED_NOT_ABSENT,  };

  @BuiltValueField(wireName: r'excusedTreatment')
  RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum
  get excusedTreatment;
  // enum excusedTreatmentEnum {  POLICY_UNDEFINED,  };

  @BuiltValueField(wireName: r'excusedAppliedBasis')
  RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum
  get excusedAppliedBasis;
  // enum excusedAppliedBasisEnum {  COUNTED_IN_DENOMINATOR_NOT_NUMERATOR,  };

  @BuiltValueField(wireName: r'weightedCredit')
  RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum get weightedCredit;
  // enum weightedCreditEnum {  UNAVAILABLE,  };

  @BuiltValueField(wireName: r'accommodation')
  RecordBoundariesAttendanceProjectionDtoAccommodationEnum get accommodation;
  // enum accommodationEnum {  UNAVAILABLE,  };

  /// No truancy, conduct, risk or progression decision is derived
  @BuiltValueField(wireName: r'decisionUse')
  RecordBoundariesAttendanceProjectionDtoDecisionUseEnum get decisionUse;
  // enum decisionUseEnum {  NONE,  };

  RecordBoundariesAttendanceProjectionDto._();

  factory RecordBoundariesAttendanceProjectionDto([
    void updates(RecordBoundariesAttendanceProjectionDtoBuilder b),
  ]) = _$RecordBoundariesAttendanceProjectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesAttendanceProjectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesAttendanceProjectionDto> get serializer =>
      _$RecordBoundariesAttendanceProjectionDtoSerializer();
}

class _$RecordBoundariesAttendanceProjectionDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesAttendanceProjectionDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesAttendanceProjectionDto,
    _$RecordBoundariesAttendanceProjectionDto,
  ];

  @override
  final String wireName = r'RecordBoundariesAttendanceProjectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesAttendanceProjectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'present';
    yield serializers.serialize(
      object.present,
      specifiedType: const FullType(num),
    );
    yield r'absent';
    yield serializers.serialize(
      object.absent,
      specifiedType: const FullType(num),
    );
    yield r'late';
    yield serializers.serialize(
      object.late_,
      specifiedType: const FullType(num),
    );
    yield r'excused';
    yield serializers.serialize(
      object.excused,
      specifiedType: const FullType(num),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'numerator';
    yield serializers.serialize(
      object.numerator,
      specifiedType: const FullType(num),
    );
    yield r'denominator';
    yield serializers.serialize(
      object.denominator,
      specifiedType: const FullType(num),
    );
    yield r'exclusions';
    yield serializers.serialize(
      object.exclusions,
      specifiedType: const FullType(num),
    );
    yield r'exclusionBasis';
    yield serializers.serialize(
      object.exclusionBasis,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum,
      ),
    );
    yield r'attendanceRate';
    yield serializers.serialize(
      object.attendanceRate,
      specifiedType: const FullType(num),
    );
    yield r'labelledRate';
    yield object.labelledRate == null
        ? null
        : serializers.serialize(
            object.labelledRate,
            specifiedType: const FullType.nullable(num),
          );
    yield r'rateState';
    yield serializers.serialize(
      object.rateState,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoRateStateEnum,
      ),
    );
    yield r'rateBasis';
    yield serializers.serialize(
      object.rateBasis,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoRateBasisEnum,
      ),
    );
    yield r'period';
    yield serializers.serialize(
      object.period,
      specifiedType: const FullType(RecordBoundariesAttendancePeriodDto),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'policyVersion';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(
              RecordBoundariesAttendancePolicyVersionDto,
            ),
          );
    yield r'policyState';
    yield serializers.serialize(
      object.policyState,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoPolicyStateEnum,
      ),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoCompletenessEnum,
      ),
    );
    yield r'incompleteReasons';
    yield serializers.serialize(
      object.incompleteReasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'sessionAggregation';
    yield serializers.serialize(
      object.sessionAggregation,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum,
      ),
    );
    yield r'unmarkedTreatment';
    yield serializers.serialize(
      object.unmarkedTreatment,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum,
      ),
    );
    yield r'excusedTreatment';
    yield serializers.serialize(
      object.excusedTreatment,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum,
      ),
    );
    yield r'excusedAppliedBasis';
    yield serializers.serialize(
      object.excusedAppliedBasis,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum,
      ),
    );
    yield r'weightedCredit';
    yield serializers.serialize(
      object.weightedCredit,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum,
      ),
    );
    yield r'accommodation';
    yield serializers.serialize(
      object.accommodation,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoAccommodationEnum,
      ),
    );
    yield r'decisionUse';
    yield serializers.serialize(
      object.decisionUse,
      specifiedType: const FullType(
        RecordBoundariesAttendanceProjectionDtoDecisionUseEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesAttendanceProjectionDto object, {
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
    required RecordBoundariesAttendanceProjectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'present':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.present = valueDes;
          break;
        case r'absent':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.absent = valueDes;
          break;
        case r'late':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.late_ = valueDes;
          break;
        case r'excused':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.excused = valueDes;
          break;
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        case r'numerator':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.numerator = valueDes;
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.denominator = valueDes;
          break;
        case r'exclusions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.exclusions = valueDes;
          break;
        case r'exclusionBasis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum;
          result.exclusionBasis = valueDes;
          break;
        case r'attendanceRate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attendanceRate = valueDes;
          break;
        case r'labelledRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.labelledRate = valueDes;
          break;
        case r'rateState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoRateStateEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoRateStateEnum;
          result.rateState = valueDes;
          break;
        case r'rateBasis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoRateBasisEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoRateBasisEnum;
          result.rateBasis = valueDes;
          break;
        case r'period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendancePeriodDto,
                    ),
                  )
                  as RecordBoundariesAttendancePeriodDto;
          result.period.replace(valueDes);
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'policyVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      RecordBoundariesAttendancePolicyVersionDto,
                    ),
                  )
                  as RecordBoundariesAttendancePolicyVersionDto?;
          if (valueDes == null) continue;
          result.policyVersion.replace(valueDes);
          break;
        case r'policyState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoPolicyStateEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoPolicyStateEnum;
          result.policyState = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoCompletenessEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoCompletenessEnum;
          result.completeness = valueDes;
          break;
        case r'incompleteReasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.incompleteReasons.replace(valueDes);
          break;
        case r'sessionAggregation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum;
          result.sessionAggregation = valueDes;
          break;
        case r'unmarkedTreatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum;
          result.unmarkedTreatment = valueDes;
          break;
        case r'excusedTreatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum;
          result.excusedTreatment = valueDes;
          break;
        case r'excusedAppliedBasis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum;
          result.excusedAppliedBasis = valueDes;
          break;
        case r'weightedCredit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum;
          result.weightedCredit = valueDes;
          break;
        case r'accommodation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoAccommodationEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoAccommodationEnum;
          result.accommodation = valueDes;
          break;
        case r'decisionUse':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceProjectionDtoDecisionUseEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceProjectionDtoDecisionUseEnum;
          result.decisionUse = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesAttendanceProjectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesAttendanceProjectionDtoBuilder();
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

class RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNMARKED')
  static const RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum
  UNMARKED =
      _$recordBoundariesAttendanceProjectionDtoExclusionBasisEnum_UNMARKED;

  static Serializer<RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoExclusionBasisEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum>
  get values =>
      _$recordBoundariesAttendanceProjectionDtoExclusionBasisEnumValues;
  static RecordBoundariesAttendanceProjectionDtoExclusionBasisEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoExclusionBasisEnumValueOf(name);
}

class RecordBoundariesAttendanceProjectionDtoRateStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPUTED')
  static const RecordBoundariesAttendanceProjectionDtoRateStateEnum COMPUTED =
      _$recordBoundariesAttendanceProjectionDtoRateStateEnum_COMPUTED;
  @BuiltValueEnumConst(wireName: r'NO_MARKED_ENTRIES')
  static const RecordBoundariesAttendanceProjectionDtoRateStateEnum
  NO_MARKED_ENTRIES =
      _$recordBoundariesAttendanceProjectionDtoRateStateEnum_NO_MARKED_ENTRIES;
  @BuiltValueEnumConst(wireName: r'POLICY_UNPUBLISHED')
  static const RecordBoundariesAttendanceProjectionDtoRateStateEnum
  POLICY_UNPUBLISHED =
      _$recordBoundariesAttendanceProjectionDtoRateStateEnum_POLICY_UNPUBLISHED;

  static Serializer<RecordBoundariesAttendanceProjectionDtoRateStateEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoRateStateEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoRateStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoRateStateEnum>
  get values => _$recordBoundariesAttendanceProjectionDtoRateStateEnumValues;
  static RecordBoundariesAttendanceProjectionDtoRateStateEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoRateStateEnumValueOf(name);
}

class RecordBoundariesAttendanceProjectionDtoRateBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT_OVER_COUNTED_MARKS')
  static const RecordBoundariesAttendanceProjectionDtoRateBasisEnum
  PRESENT_OVER_COUNTED_MARKS =
      _$recordBoundariesAttendanceProjectionDtoRateBasisEnum_PRESENT_OVER_COUNTED_MARKS;

  static Serializer<RecordBoundariesAttendanceProjectionDtoRateBasisEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoRateBasisEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoRateBasisEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoRateBasisEnum>
  get values => _$recordBoundariesAttendanceProjectionDtoRateBasisEnumValues;
  static RecordBoundariesAttendanceProjectionDtoRateBasisEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoRateBasisEnumValueOf(name);
}

class RecordBoundariesAttendanceProjectionDtoPolicyStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BOUND')
  static const RecordBoundariesAttendanceProjectionDtoPolicyStateEnum BOUND =
      _$recordBoundariesAttendanceProjectionDtoPolicyStateEnum_BOUND;
  @BuiltValueEnumConst(wireName: r'POLICY_UNPUBLISHED')
  static const RecordBoundariesAttendanceProjectionDtoPolicyStateEnum
  POLICY_UNPUBLISHED =
      _$recordBoundariesAttendanceProjectionDtoPolicyStateEnum_POLICY_UNPUBLISHED;
  @BuiltValueEnumConst(wireName: r'POLICY_SCOPE_UNRESOLVED')
  static const RecordBoundariesAttendanceProjectionDtoPolicyStateEnum
  POLICY_SCOPE_UNRESOLVED =
      _$recordBoundariesAttendanceProjectionDtoPolicyStateEnum_POLICY_SCOPE_UNRESOLVED;

  static Serializer<RecordBoundariesAttendanceProjectionDtoPolicyStateEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoPolicyStateEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoPolicyStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoPolicyStateEnum>
  get values => _$recordBoundariesAttendanceProjectionDtoPolicyStateEnumValues;
  static RecordBoundariesAttendanceProjectionDtoPolicyStateEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoPolicyStateEnumValueOf(name);
}

class RecordBoundariesAttendanceProjectionDtoCompletenessEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const RecordBoundariesAttendanceProjectionDtoCompletenessEnum
  COMPLETE = _$recordBoundariesAttendanceProjectionDtoCompletenessEnum_COMPLETE;
  @BuiltValueEnumConst(wireName: r'INCOMPLETE')
  static const RecordBoundariesAttendanceProjectionDtoCompletenessEnum
  INCOMPLETE =
      _$recordBoundariesAttendanceProjectionDtoCompletenessEnum_INCOMPLETE;

  static Serializer<RecordBoundariesAttendanceProjectionDtoCompletenessEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoCompletenessEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoCompletenessEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoCompletenessEnum>
  get values => _$recordBoundariesAttendanceProjectionDtoCompletenessEnumValues;
  static RecordBoundariesAttendanceProjectionDtoCompletenessEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoCompletenessEnumValueOf(name);
}

class RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PER_LEARNER_SESSION_MARK')
  static const RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum
  PER_LEARNER_SESSION_MARK =
      _$recordBoundariesAttendanceProjectionDtoSessionAggregationEnum_PER_LEARNER_SESSION_MARK;

  static Serializer<
    RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum
  >
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoSessionAggregationEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum._(
    String name,
  ) : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum>
  get values =>
      _$recordBoundariesAttendanceProjectionDtoSessionAggregationEnumValues;
  static RecordBoundariesAttendanceProjectionDtoSessionAggregationEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoSessionAggregationEnumValueOf(
    name,
  );
}

class RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EXCLUDED_NOT_ABSENT')
  static const RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum
  EXCLUDED_NOT_ABSENT =
      _$recordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum_EXCLUDED_NOT_ABSENT;

  static Serializer<
    RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum
  >
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum._(
    String name,
  ) : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum>
  get values =>
      _$recordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnumValues;
  static RecordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoUnmarkedTreatmentEnumValueOf(
    name,
  );
}

class RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'POLICY_UNDEFINED')
  static const RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum
  POLICY_UNDEFINED =
      _$recordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum_POLICY_UNDEFINED;

  static Serializer<RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoExcusedTreatmentEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum._(
    String name,
  ) : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum>
  get values =>
      _$recordBoundariesAttendanceProjectionDtoExcusedTreatmentEnumValues;
  static RecordBoundariesAttendanceProjectionDtoExcusedTreatmentEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoExcusedTreatmentEnumValueOf(
    name,
  );
}

class RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COUNTED_IN_DENOMINATOR_NOT_NUMERATOR')
  static const RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum
  COUNTED_IN_DENOMINATOR_NOT_NUMERATOR =
      _$recordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum_COUNTED_IN_DENOMINATOR_NOT_NUMERATOR;

  static Serializer<
    RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum
  >
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum
  >
  get values =>
      _$recordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnumValues;
  static RecordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoExcusedAppliedBasisEnumValueOf(
    name,
  );
}

class RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum
  UNAVAILABLE =
      _$recordBoundariesAttendanceProjectionDtoWeightedCreditEnum_UNAVAILABLE;

  static Serializer<RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoWeightedCreditEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum>
  get values =>
      _$recordBoundariesAttendanceProjectionDtoWeightedCreditEnumValues;
  static RecordBoundariesAttendanceProjectionDtoWeightedCreditEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoWeightedCreditEnumValueOf(name);
}

class RecordBoundariesAttendanceProjectionDtoAccommodationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const RecordBoundariesAttendanceProjectionDtoAccommodationEnum
  UNAVAILABLE =
      _$recordBoundariesAttendanceProjectionDtoAccommodationEnum_UNAVAILABLE;

  static Serializer<RecordBoundariesAttendanceProjectionDtoAccommodationEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoAccommodationEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoAccommodationEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoAccommodationEnum>
  get values =>
      _$recordBoundariesAttendanceProjectionDtoAccommodationEnumValues;
  static RecordBoundariesAttendanceProjectionDtoAccommodationEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoAccommodationEnumValueOf(name);
}

class RecordBoundariesAttendanceProjectionDtoDecisionUseEnum extends EnumClass {
  /// No truancy, conduct, risk or progression decision is derived
  @BuiltValueEnumConst(wireName: r'NONE')
  static const RecordBoundariesAttendanceProjectionDtoDecisionUseEnum NONE =
      _$recordBoundariesAttendanceProjectionDtoDecisionUseEnum_NONE;

  static Serializer<RecordBoundariesAttendanceProjectionDtoDecisionUseEnum>
  get serializer =>
      _$recordBoundariesAttendanceProjectionDtoDecisionUseEnumSerializer;

  const RecordBoundariesAttendanceProjectionDtoDecisionUseEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceProjectionDtoDecisionUseEnum>
  get values => _$recordBoundariesAttendanceProjectionDtoDecisionUseEnumValues;
  static RecordBoundariesAttendanceProjectionDtoDecisionUseEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceProjectionDtoDecisionUseEnumValueOf(name);
}
