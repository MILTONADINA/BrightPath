//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_onboard_membership_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_onboard_result_dto.g.dart';

/// LearnerOnboardResultDto
///
/// Properties:
/// * [mode]
/// * [outcome] - VALID: the validation pass found no refusal and wrote nothing. CREATED / RECONCILED: the learner was created or matched by learner number, then enrolled. REPLAYED: the same intent already committed; no second effect.
/// * [learnerAction]
/// * [learnerId] - Null on a validation pass that would create a new learner
/// * [membership]
@BuiltValue()
abstract class LearnerOnboardResultDto
    implements Built<LearnerOnboardResultDto, LearnerOnboardResultDtoBuilder> {
  @BuiltValueField(wireName: r'mode')
  LearnerOnboardResultDtoModeEnum get mode;
  // enum modeEnum {  validate,  commit,  };

  /// VALID: the validation pass found no refusal and wrote nothing. CREATED / RECONCILED: the learner was created or matched by learner number, then enrolled. REPLAYED: the same intent already committed; no second effect.
  @BuiltValueField(wireName: r'outcome')
  LearnerOnboardResultDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  VALID,  CREATED,  RECONCILED,  REPLAYED,  };

  @BuiltValueField(wireName: r'learner_action')
  LearnerOnboardResultDtoLearnerActionEnum? get learnerAction;
  // enum learnerActionEnum {  CREATE,  RECONCILE,  };

  /// Null on a validation pass that would create a new learner
  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  @BuiltValueField(wireName: r'membership')
  LearnerOnboardMembershipDto? get membership;

  LearnerOnboardResultDto._();

  factory LearnerOnboardResultDto([
    void updates(LearnerOnboardResultDtoBuilder b),
  ]) = _$LearnerOnboardResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerOnboardResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerOnboardResultDto> get serializer =>
      _$LearnerOnboardResultDtoSerializer();
}

class _$LearnerOnboardResultDtoSerializer
    implements PrimitiveSerializer<LearnerOnboardResultDto> {
  @override
  final Iterable<Type> types = const [
    LearnerOnboardResultDto,
    _$LearnerOnboardResultDto,
  ];

  @override
  final String wireName = r'LearnerOnboardResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerOnboardResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(LearnerOnboardResultDtoModeEnum),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(LearnerOnboardResultDtoOutcomeEnum),
    );
    if (object.learnerAction != null) {
      yield r'learner_action';
      yield serializers.serialize(
        object.learnerAction,
        specifiedType: const FullType(LearnerOnboardResultDtoLearnerActionEnum),
      );
    }
    yield r'learner_id';
    yield object.learnerId == null
        ? null
        : serializers.serialize(
            object.learnerId,
            specifiedType: const FullType.nullable(String),
          );
    if (object.membership != null) {
      yield r'membership';
      yield serializers.serialize(
        object.membership,
        specifiedType: const FullType(LearnerOnboardMembershipDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerOnboardResultDto object, {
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
    required LearnerOnboardResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerOnboardResultDtoModeEnum),
          ) as LearnerOnboardResultDtoModeEnum;
          result.mode = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerOnboardResultDtoOutcomeEnum),
          ) as LearnerOnboardResultDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'learner_action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              LearnerOnboardResultDtoLearnerActionEnum,
            ),
          ) as LearnerOnboardResultDtoLearnerActionEnum;
          result.learnerAction = valueDes;
          break;
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.learnerId = valueDes;
          break;
        case r'membership':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerOnboardMembershipDto),
          ) as LearnerOnboardMembershipDto;
          result.membership.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerOnboardResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerOnboardResultDtoBuilder();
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

class LearnerOnboardResultDtoModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'validate')
  static const LearnerOnboardResultDtoModeEnum validate =
      _$learnerOnboardResultDtoModeEnum_validate;
  @BuiltValueEnumConst(wireName: r'commit')
  static const LearnerOnboardResultDtoModeEnum commit =
      _$learnerOnboardResultDtoModeEnum_commit;

  static Serializer<LearnerOnboardResultDtoModeEnum> get serializer =>
      _$learnerOnboardResultDtoModeEnumSerializer;

  const LearnerOnboardResultDtoModeEnum._(String name) : super(name);

  static BuiltSet<LearnerOnboardResultDtoModeEnum> get values =>
      _$learnerOnboardResultDtoModeEnumValues;
  static LearnerOnboardResultDtoModeEnum valueOf(String name) =>
      _$learnerOnboardResultDtoModeEnumValueOf(name);
}

class LearnerOnboardResultDtoOutcomeEnum extends EnumClass {
  /// VALID: the validation pass found no refusal and wrote nothing. CREATED / RECONCILED: the learner was created or matched by learner number, then enrolled. REPLAYED: the same intent already committed; no second effect.
  @BuiltValueEnumConst(wireName: r'VALID')
  static const LearnerOnboardResultDtoOutcomeEnum VALID =
      _$learnerOnboardResultDtoOutcomeEnum_VALID;

  /// VALID: the validation pass found no refusal and wrote nothing. CREATED / RECONCILED: the learner was created or matched by learner number, then enrolled. REPLAYED: the same intent already committed; no second effect.
  @BuiltValueEnumConst(wireName: r'CREATED')
  static const LearnerOnboardResultDtoOutcomeEnum CREATED =
      _$learnerOnboardResultDtoOutcomeEnum_CREATED;

  /// VALID: the validation pass found no refusal and wrote nothing. CREATED / RECONCILED: the learner was created or matched by learner number, then enrolled. REPLAYED: the same intent already committed; no second effect.
  @BuiltValueEnumConst(wireName: r'RECONCILED')
  static const LearnerOnboardResultDtoOutcomeEnum RECONCILED =
      _$learnerOnboardResultDtoOutcomeEnum_RECONCILED;

  /// VALID: the validation pass found no refusal and wrote nothing. CREATED / RECONCILED: the learner was created or matched by learner number, then enrolled. REPLAYED: the same intent already committed; no second effect.
  @BuiltValueEnumConst(wireName: r'REPLAYED')
  static const LearnerOnboardResultDtoOutcomeEnum REPLAYED =
      _$learnerOnboardResultDtoOutcomeEnum_REPLAYED;

  static Serializer<LearnerOnboardResultDtoOutcomeEnum> get serializer =>
      _$learnerOnboardResultDtoOutcomeEnumSerializer;

  const LearnerOnboardResultDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<LearnerOnboardResultDtoOutcomeEnum> get values =>
      _$learnerOnboardResultDtoOutcomeEnumValues;
  static LearnerOnboardResultDtoOutcomeEnum valueOf(String name) =>
      _$learnerOnboardResultDtoOutcomeEnumValueOf(name);
}

class LearnerOnboardResultDtoLearnerActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CREATE')
  static const LearnerOnboardResultDtoLearnerActionEnum CREATE =
      _$learnerOnboardResultDtoLearnerActionEnum_CREATE;
  @BuiltValueEnumConst(wireName: r'RECONCILE')
  static const LearnerOnboardResultDtoLearnerActionEnum RECONCILE =
      _$learnerOnboardResultDtoLearnerActionEnum_RECONCILE;

  static Serializer<LearnerOnboardResultDtoLearnerActionEnum> get serializer =>
      _$learnerOnboardResultDtoLearnerActionEnumSerializer;

  const LearnerOnboardResultDtoLearnerActionEnum._(String name) : super(name);

  static BuiltSet<LearnerOnboardResultDtoLearnerActionEnum> get values =>
      _$learnerOnboardResultDtoLearnerActionEnumValues;
  static LearnerOnboardResultDtoLearnerActionEnum valueOf(String name) =>
      _$learnerOnboardResultDtoLearnerActionEnumValueOf(name);
}
