//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'gpa_rule_treatments_response_dto.g.dart';

/// GpaRuleTreatmentsResponseDto
///
/// Properties:
/// * [publicationStates]
/// * [periods]
/// * [attemptedVsEarned]
/// * [transfer]
/// * [failed]
/// * [withdrawn]
/// * [incomplete]
/// * [repeats]
/// * [amnesty]
/// * [programmeChange]
/// * [rounding]
@BuiltValue()
abstract class GpaRuleTreatmentsResponseDto
    implements
        Built<
          GpaRuleTreatmentsResponseDto,
          GpaRuleTreatmentsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'publication_states')
  GpaRuleTreatmentsResponseDtoPublicationStatesEnum get publicationStates;
  // enum publicationStatesEnum {  published,  };

  @BuiltValueField(wireName: r'periods')
  GpaRuleTreatmentsResponseDtoPeriodsEnum get periods;
  // enum periodsEnum {  all_terms,  };

  @BuiltValueField(wireName: r'attempted_vs_earned')
  GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum get attemptedVsEarned;
  // enum attemptedVsEarnedEnum {  earned_credits,  attempted_credits,  };

  @BuiltValueField(wireName: r'transfer')
  GpaRuleTreatmentsResponseDtoTransferEnum get transfer;
  // enum transferEnum {  include,  exclude,  };

  @BuiltValueField(wireName: r'failed')
  GpaRuleTreatmentsResponseDtoFailedEnum get failed;
  // enum failedEnum {  include_zero,  };

  @BuiltValueField(wireName: r'withdrawn')
  GpaRuleTreatmentsResponseDtoWithdrawnEnum get withdrawn;
  // enum withdrawnEnum {  include,  exclude,  };

  @BuiltValueField(wireName: r'incomplete')
  GpaRuleTreatmentsResponseDtoIncompleteEnum get incomplete;
  // enum incompleteEnum {  exclude,  };

  @BuiltValueField(wireName: r'repeats')
  GpaRuleTreatmentsResponseDtoRepeatsEnum get repeats;
  // enum repeatsEnum {  latest_attempt,  all_attempts,  };

  @BuiltValueField(wireName: r'amnesty')
  GpaRuleTreatmentsResponseDtoAmnestyEnum get amnesty;
  // enum amnestyEnum {  none,  };

  @BuiltValueField(wireName: r'programme_change')
  GpaRuleTreatmentsResponseDtoProgrammeChangeEnum get programmeChange;
  // enum programmeChangeEnum {  carry_forward,  };

  @BuiltValueField(wireName: r'rounding')
  GpaRuleTreatmentsResponseDtoRoundingEnum get rounding;
  // enum roundingEnum {  half_up_2dp,  };

  GpaRuleTreatmentsResponseDto._();

  factory GpaRuleTreatmentsResponseDto([
    void updates(GpaRuleTreatmentsResponseDtoBuilder b),
  ]) = _$GpaRuleTreatmentsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GpaRuleTreatmentsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GpaRuleTreatmentsResponseDto> get serializer =>
      _$GpaRuleTreatmentsResponseDtoSerializer();
}

class _$GpaRuleTreatmentsResponseDtoSerializer
    implements PrimitiveSerializer<GpaRuleTreatmentsResponseDto> {
  @override
  final Iterable<Type> types = const [
    GpaRuleTreatmentsResponseDto,
    _$GpaRuleTreatmentsResponseDto,
  ];

  @override
  final String wireName = r'GpaRuleTreatmentsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GpaRuleTreatmentsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publication_states';
    yield serializers.serialize(
      object.publicationStates,
      specifiedType: const FullType(
        GpaRuleTreatmentsResponseDtoPublicationStatesEnum,
      ),
    );
    yield r'periods';
    yield serializers.serialize(
      object.periods,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDtoPeriodsEnum),
    );
    yield r'attempted_vs_earned';
    yield serializers.serialize(
      object.attemptedVsEarned,
      specifiedType: const FullType(
        GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum,
      ),
    );
    yield r'transfer';
    yield serializers.serialize(
      object.transfer,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDtoTransferEnum),
    );
    yield r'failed';
    yield serializers.serialize(
      object.failed,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDtoFailedEnum),
    );
    yield r'withdrawn';
    yield serializers.serialize(
      object.withdrawn,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDtoWithdrawnEnum),
    );
    yield r'incomplete';
    yield serializers.serialize(
      object.incomplete,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDtoIncompleteEnum),
    );
    yield r'repeats';
    yield serializers.serialize(
      object.repeats,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDtoRepeatsEnum),
    );
    yield r'amnesty';
    yield serializers.serialize(
      object.amnesty,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDtoAmnestyEnum),
    );
    yield r'programme_change';
    yield serializers.serialize(
      object.programmeChange,
      specifiedType: const FullType(
        GpaRuleTreatmentsResponseDtoProgrammeChangeEnum,
      ),
    );
    yield r'rounding';
    yield serializers.serialize(
      object.rounding,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDtoRoundingEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GpaRuleTreatmentsResponseDto object, {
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
    required GpaRuleTreatmentsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'publication_states':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoPublicationStatesEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoPublicationStatesEnum;
          result.publicationStates = valueDes;
          break;
        case r'periods':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoPeriodsEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoPeriodsEnum;
          result.periods = valueDes;
          break;
        case r'attempted_vs_earned':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum;
          result.attemptedVsEarned = valueDes;
          break;
        case r'transfer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoTransferEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoTransferEnum;
          result.transfer = valueDes;
          break;
        case r'failed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoFailedEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoFailedEnum;
          result.failed = valueDes;
          break;
        case r'withdrawn':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoWithdrawnEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoWithdrawnEnum;
          result.withdrawn = valueDes;
          break;
        case r'incomplete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoIncompleteEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoIncompleteEnum;
          result.incomplete = valueDes;
          break;
        case r'repeats':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoRepeatsEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoRepeatsEnum;
          result.repeats = valueDes;
          break;
        case r'amnesty':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoAmnestyEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoAmnestyEnum;
          result.amnesty = valueDes;
          break;
        case r'programme_change':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoProgrammeChangeEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoProgrammeChangeEnum;
          result.programmeChange = valueDes;
          break;
        case r'rounding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GpaRuleTreatmentsResponseDtoRoundingEnum,
                    ),
                  )
                  as GpaRuleTreatmentsResponseDtoRoundingEnum;
          result.rounding = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GpaRuleTreatmentsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GpaRuleTreatmentsResponseDtoBuilder();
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

class GpaRuleTreatmentsResponseDtoPublicationStatesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const GpaRuleTreatmentsResponseDtoPublicationStatesEnum published =
      _$gpaRuleTreatmentsResponseDtoPublicationStatesEnum_published;

  static Serializer<GpaRuleTreatmentsResponseDtoPublicationStatesEnum>
  get serializer =>
      _$gpaRuleTreatmentsResponseDtoPublicationStatesEnumSerializer;

  const GpaRuleTreatmentsResponseDtoPublicationStatesEnum._(String name)
    : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoPublicationStatesEnum>
  get values => _$gpaRuleTreatmentsResponseDtoPublicationStatesEnumValues;
  static GpaRuleTreatmentsResponseDtoPublicationStatesEnum valueOf(
    String name,
  ) => _$gpaRuleTreatmentsResponseDtoPublicationStatesEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoPeriodsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'all_terms')
  static const GpaRuleTreatmentsResponseDtoPeriodsEnum allTerms =
      _$gpaRuleTreatmentsResponseDtoPeriodsEnum_allTerms;

  static Serializer<GpaRuleTreatmentsResponseDtoPeriodsEnum> get serializer =>
      _$gpaRuleTreatmentsResponseDtoPeriodsEnumSerializer;

  const GpaRuleTreatmentsResponseDtoPeriodsEnum._(String name) : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoPeriodsEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoPeriodsEnumValues;
  static GpaRuleTreatmentsResponseDtoPeriodsEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoPeriodsEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'earned_credits')
  static const GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum earnedCredits =
      _$gpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum_earnedCredits;
  @BuiltValueEnumConst(wireName: r'attempted_credits')
  static const GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum
  attemptedCredits =
      _$gpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum_attemptedCredits;

  static Serializer<GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum>
  get serializer =>
      _$gpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnumSerializer;

  const GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum._(String name)
    : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum>
  get values => _$gpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnumValues;
  static GpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnum valueOf(
    String name,
  ) => _$gpaRuleTreatmentsResponseDtoAttemptedVsEarnedEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoTransferEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'include')
  static const GpaRuleTreatmentsResponseDtoTransferEnum include =
      _$gpaRuleTreatmentsResponseDtoTransferEnum_include;
  @BuiltValueEnumConst(wireName: r'exclude')
  static const GpaRuleTreatmentsResponseDtoTransferEnum exclude =
      _$gpaRuleTreatmentsResponseDtoTransferEnum_exclude;

  static Serializer<GpaRuleTreatmentsResponseDtoTransferEnum> get serializer =>
      _$gpaRuleTreatmentsResponseDtoTransferEnumSerializer;

  const GpaRuleTreatmentsResponseDtoTransferEnum._(String name) : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoTransferEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoTransferEnumValues;
  static GpaRuleTreatmentsResponseDtoTransferEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoTransferEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoFailedEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'include_zero')
  static const GpaRuleTreatmentsResponseDtoFailedEnum includeZero =
      _$gpaRuleTreatmentsResponseDtoFailedEnum_includeZero;

  static Serializer<GpaRuleTreatmentsResponseDtoFailedEnum> get serializer =>
      _$gpaRuleTreatmentsResponseDtoFailedEnumSerializer;

  const GpaRuleTreatmentsResponseDtoFailedEnum._(String name) : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoFailedEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoFailedEnumValues;
  static GpaRuleTreatmentsResponseDtoFailedEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoFailedEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoWithdrawnEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'include')
  static const GpaRuleTreatmentsResponseDtoWithdrawnEnum include =
      _$gpaRuleTreatmentsResponseDtoWithdrawnEnum_include;
  @BuiltValueEnumConst(wireName: r'exclude')
  static const GpaRuleTreatmentsResponseDtoWithdrawnEnum exclude =
      _$gpaRuleTreatmentsResponseDtoWithdrawnEnum_exclude;

  static Serializer<GpaRuleTreatmentsResponseDtoWithdrawnEnum> get serializer =>
      _$gpaRuleTreatmentsResponseDtoWithdrawnEnumSerializer;

  const GpaRuleTreatmentsResponseDtoWithdrawnEnum._(String name) : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoWithdrawnEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoWithdrawnEnumValues;
  static GpaRuleTreatmentsResponseDtoWithdrawnEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoWithdrawnEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoIncompleteEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'exclude')
  static const GpaRuleTreatmentsResponseDtoIncompleteEnum exclude =
      _$gpaRuleTreatmentsResponseDtoIncompleteEnum_exclude;

  static Serializer<GpaRuleTreatmentsResponseDtoIncompleteEnum>
  get serializer => _$gpaRuleTreatmentsResponseDtoIncompleteEnumSerializer;

  const GpaRuleTreatmentsResponseDtoIncompleteEnum._(String name) : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoIncompleteEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoIncompleteEnumValues;
  static GpaRuleTreatmentsResponseDtoIncompleteEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoIncompleteEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoRepeatsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'latest_attempt')
  static const GpaRuleTreatmentsResponseDtoRepeatsEnum latestAttempt =
      _$gpaRuleTreatmentsResponseDtoRepeatsEnum_latestAttempt;
  @BuiltValueEnumConst(wireName: r'all_attempts')
  static const GpaRuleTreatmentsResponseDtoRepeatsEnum allAttempts =
      _$gpaRuleTreatmentsResponseDtoRepeatsEnum_allAttempts;

  static Serializer<GpaRuleTreatmentsResponseDtoRepeatsEnum> get serializer =>
      _$gpaRuleTreatmentsResponseDtoRepeatsEnumSerializer;

  const GpaRuleTreatmentsResponseDtoRepeatsEnum._(String name) : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoRepeatsEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoRepeatsEnumValues;
  static GpaRuleTreatmentsResponseDtoRepeatsEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoRepeatsEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoAmnestyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const GpaRuleTreatmentsResponseDtoAmnestyEnum none =
      _$gpaRuleTreatmentsResponseDtoAmnestyEnum_none;

  static Serializer<GpaRuleTreatmentsResponseDtoAmnestyEnum> get serializer =>
      _$gpaRuleTreatmentsResponseDtoAmnestyEnumSerializer;

  const GpaRuleTreatmentsResponseDtoAmnestyEnum._(String name) : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoAmnestyEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoAmnestyEnumValues;
  static GpaRuleTreatmentsResponseDtoAmnestyEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoAmnestyEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoProgrammeChangeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'carry_forward')
  static const GpaRuleTreatmentsResponseDtoProgrammeChangeEnum carryForward =
      _$gpaRuleTreatmentsResponseDtoProgrammeChangeEnum_carryForward;

  static Serializer<GpaRuleTreatmentsResponseDtoProgrammeChangeEnum>
  get serializer => _$gpaRuleTreatmentsResponseDtoProgrammeChangeEnumSerializer;

  const GpaRuleTreatmentsResponseDtoProgrammeChangeEnum._(String name)
    : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoProgrammeChangeEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoProgrammeChangeEnumValues;
  static GpaRuleTreatmentsResponseDtoProgrammeChangeEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoProgrammeChangeEnumValueOf(name);
}

class GpaRuleTreatmentsResponseDtoRoundingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'half_up_2dp')
  static const GpaRuleTreatmentsResponseDtoRoundingEnum halfUp2dp =
      _$gpaRuleTreatmentsResponseDtoRoundingEnum_halfUp2dp;

  static Serializer<GpaRuleTreatmentsResponseDtoRoundingEnum> get serializer =>
      _$gpaRuleTreatmentsResponseDtoRoundingEnumSerializer;

  const GpaRuleTreatmentsResponseDtoRoundingEnum._(String name) : super(name);

  static BuiltSet<GpaRuleTreatmentsResponseDtoRoundingEnum> get values =>
      _$gpaRuleTreatmentsResponseDtoRoundingEnumValues;
  static GpaRuleTreatmentsResponseDtoRoundingEnum valueOf(String name) =>
      _$gpaRuleTreatmentsResponseDtoRoundingEnumValueOf(name);
}
