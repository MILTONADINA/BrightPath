//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_record_eligibility_decision_dto.g.dart';

/// TertiaryRecordEligibilityDecisionDto
///
/// Properties:
/// * [intentId]
/// * [learnerId]
/// * [cohortId]
/// * [examRef]
/// * [examVersion]
/// * [ruleId] - Approved ELIGIBILITY rule version
/// * [projectionVersion] - The projection version the decider reviewed
/// * [baseVersion] - Current chain version (0 when none)
/// * [state]
/// * [kind]
/// * [reason]
/// * [noticeReference]
/// * [appealWindowEnds]
/// * [overrideExpires] - Required for OVERRIDE
/// * [supersedesId] - Required when base_version > 0
@BuiltValue()
abstract class TertiaryRecordEligibilityDecisionDto
    implements
        Built<
          TertiaryRecordEligibilityDecisionDto,
          TertiaryRecordEligibilityDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'exam_ref')
  String get examRef;

  @BuiltValueField(wireName: r'exam_version')
  num get examVersion;

  /// Approved ELIGIBILITY rule version
  @BuiltValueField(wireName: r'rule_id')
  String get ruleId;

  /// The projection version the decider reviewed
  @BuiltValueField(wireName: r'projection_version')
  String get projectionVersion;

  /// Current chain version (0 when none)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'state')
  TertiaryRecordEligibilityDecisionDtoStateEnum get state;
  // enum stateEnum {  ELIGIBLE,  INELIGIBLE,  PENDING,  UNDER_REVIEW,  APPEALED,  OVERRIDDEN,  };

  @BuiltValueField(wireName: r'kind')
  TertiaryRecordEligibilityDecisionDtoKindEnum get kind;
  // enum kindEnum {  DECISION,  OVERRIDE,  CORRECTION,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'notice_reference')
  String? get noticeReference;

  @BuiltValueField(wireName: r'appeal_window_ends')
  DateTime? get appealWindowEnds;

  /// Required for OVERRIDE
  @BuiltValueField(wireName: r'override_expires')
  DateTime? get overrideExpires;

  /// Required when base_version > 0
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryRecordEligibilityDecisionDto._();

  factory TertiaryRecordEligibilityDecisionDto([
    void updates(TertiaryRecordEligibilityDecisionDtoBuilder b),
  ]) = _$TertiaryRecordEligibilityDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRecordEligibilityDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRecordEligibilityDecisionDto> get serializer =>
      _$TertiaryRecordEligibilityDecisionDtoSerializer();
}

class _$TertiaryRecordEligibilityDecisionDtoSerializer
    implements PrimitiveSerializer<TertiaryRecordEligibilityDecisionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRecordEligibilityDecisionDto,
    _$TertiaryRecordEligibilityDecisionDto,
  ];

  @override
  final String wireName = r'TertiaryRecordEligibilityDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRecordEligibilityDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'exam_ref';
    yield serializers.serialize(
      object.examRef,
      specifiedType: const FullType(String),
    );
    yield r'exam_version';
    yield serializers.serialize(
      object.examVersion,
      specifiedType: const FullType(num),
    );
    yield r'rule_id';
    yield serializers.serialize(
      object.ruleId,
      specifiedType: const FullType(String),
    );
    yield r'projection_version';
    yield serializers.serialize(
      object.projectionVersion,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TertiaryRecordEligibilityDecisionDtoStateEnum,
      ),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        TertiaryRecordEligibilityDecisionDtoKindEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.noticeReference != null) {
      yield r'notice_reference';
      yield serializers.serialize(
        object.noticeReference,
        specifiedType: const FullType(String),
      );
    }
    if (object.appealWindowEnds != null) {
      yield r'appeal_window_ends';
      yield serializers.serialize(
        object.appealWindowEnds,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.overrideExpires != null) {
      yield r'override_expires';
      yield serializers.serialize(
        object.overrideExpires,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRecordEligibilityDecisionDto object, {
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
    required TertiaryRecordEligibilityDecisionDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'exam_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examRef = valueDes;
          break;
        case r'exam_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.examVersion = valueDes;
          break;
        case r'rule_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleId = valueDes;
          break;
        case r'projection_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectionVersion = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRecordEligibilityDecisionDtoStateEnum,
                    ),
                  )
                  as TertiaryRecordEligibilityDecisionDtoStateEnum;
          result.state = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRecordEligibilityDecisionDtoKindEnum,
                    ),
                  )
                  as TertiaryRecordEligibilityDecisionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'notice_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeReference = valueDes;
          break;
        case r'appeal_window_ends':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.appealWindowEnds = valueDes;
          break;
        case r'override_expires':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.overrideExpires = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRecordEligibilityDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRecordEligibilityDecisionDtoBuilder();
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

class TertiaryRecordEligibilityDecisionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ELIGIBLE')
  static const TertiaryRecordEligibilityDecisionDtoStateEnum ELIGIBLE =
      _$tertiaryRecordEligibilityDecisionDtoStateEnum_ELIGIBLE;
  @BuiltValueEnumConst(wireName: r'INELIGIBLE')
  static const TertiaryRecordEligibilityDecisionDtoStateEnum INELIGIBLE =
      _$tertiaryRecordEligibilityDecisionDtoStateEnum_INELIGIBLE;
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const TertiaryRecordEligibilityDecisionDtoStateEnum PENDING =
      _$tertiaryRecordEligibilityDecisionDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const TertiaryRecordEligibilityDecisionDtoStateEnum UNDER_REVIEW =
      _$tertiaryRecordEligibilityDecisionDtoStateEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'APPEALED')
  static const TertiaryRecordEligibilityDecisionDtoStateEnum APPEALED =
      _$tertiaryRecordEligibilityDecisionDtoStateEnum_APPEALED;
  @BuiltValueEnumConst(wireName: r'OVERRIDDEN')
  static const TertiaryRecordEligibilityDecisionDtoStateEnum OVERRIDDEN =
      _$tertiaryRecordEligibilityDecisionDtoStateEnum_OVERRIDDEN;

  static Serializer<TertiaryRecordEligibilityDecisionDtoStateEnum>
  get serializer => _$tertiaryRecordEligibilityDecisionDtoStateEnumSerializer;

  const TertiaryRecordEligibilityDecisionDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRecordEligibilityDecisionDtoStateEnum> get values =>
      _$tertiaryRecordEligibilityDecisionDtoStateEnumValues;
  static TertiaryRecordEligibilityDecisionDtoStateEnum valueOf(String name) =>
      _$tertiaryRecordEligibilityDecisionDtoStateEnumValueOf(name);
}

class TertiaryRecordEligibilityDecisionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DECISION')
  static const TertiaryRecordEligibilityDecisionDtoKindEnum DECISION =
      _$tertiaryRecordEligibilityDecisionDtoKindEnum_DECISION;
  @BuiltValueEnumConst(wireName: r'OVERRIDE')
  static const TertiaryRecordEligibilityDecisionDtoKindEnum OVERRIDE =
      _$tertiaryRecordEligibilityDecisionDtoKindEnum_OVERRIDE;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const TertiaryRecordEligibilityDecisionDtoKindEnum CORRECTION =
      _$tertiaryRecordEligibilityDecisionDtoKindEnum_CORRECTION;

  static Serializer<TertiaryRecordEligibilityDecisionDtoKindEnum>
  get serializer => _$tertiaryRecordEligibilityDecisionDtoKindEnumSerializer;

  const TertiaryRecordEligibilityDecisionDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRecordEligibilityDecisionDtoKindEnum> get values =>
      _$tertiaryRecordEligibilityDecisionDtoKindEnumValues;
  static TertiaryRecordEligibilityDecisionDtoKindEnum valueOf(String name) =>
      _$tertiaryRecordEligibilityDecisionDtoKindEnumValueOf(name);
}
