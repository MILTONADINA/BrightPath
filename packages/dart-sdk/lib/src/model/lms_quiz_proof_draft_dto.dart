//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_proof_draft_dto.g.dart';

/// LmsQuizProofDraftDto
///
/// Properties:
/// * [schoolId]
/// * [intentId]
/// * [baseVersion]
/// * [reason]
/// * [evidenceRef]
/// * [action]
/// * [profileId]
/// * [proofKind]
/// * [receiptRef]
@BuiltValue()
abstract class LmsQuizProofDraftDto
    implements Built<LmsQuizProofDraftDto, LmsQuizProofDraftDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'action')
  LmsQuizProofDraftDtoActionEnum get action;
  // enum actionEnum {  record,  withdraw,  };

  @BuiltValueField(wireName: r'profileId')
  String get profileId;

  @BuiltValueField(wireName: r'proofKind')
  LmsQuizProofDraftDtoProofKindEnum get proofKind;
  // enum proofKindEnum {  leakage_integrity_threat_model,  authoritative_timing,  bounded_attempt_package,  anti_replay,  crash_recovery,  clock_tamper,  reconciliation,  };

  @BuiltValueField(wireName: r'receiptRef')
  String get receiptRef;

  LmsQuizProofDraftDto._();

  factory LmsQuizProofDraftDto([void updates(LmsQuizProofDraftDtoBuilder b)]) =
      _$LmsQuizProofDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizProofDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizProofDraftDto> get serializer =>
      _$LmsQuizProofDraftDtoSerializer();
}

class _$LmsQuizProofDraftDtoSerializer
    implements PrimitiveSerializer<LmsQuizProofDraftDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizProofDraftDto,
    _$LmsQuizProofDraftDto
  ];

  @override
  final String wireName = r'LmsQuizProofDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizProofDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(LmsQuizProofDraftDtoActionEnum),
    );
    yield r'profileId';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'proofKind';
    yield serializers.serialize(
      object.proofKind,
      specifiedType: const FullType(LmsQuizProofDraftDtoProofKindEnum),
    );
    yield r'receiptRef';
    yield serializers.serialize(
      object.receiptRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizProofDraftDto object, {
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
    required LmsQuizProofDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schoolId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'baseVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsQuizProofDraftDtoActionEnum),
          ) as LmsQuizProofDraftDtoActionEnum;
          result.action = valueDes;
          break;
        case r'profileId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileId = valueDes;
          break;
        case r'proofKind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsQuizProofDraftDtoProofKindEnum),
          ) as LmsQuizProofDraftDtoProofKindEnum;
          result.proofKind = valueDes;
          break;
        case r'receiptRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizProofDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizProofDraftDtoBuilder();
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

class LmsQuizProofDraftDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'record')
  static const LmsQuizProofDraftDtoActionEnum record =
      _$lmsQuizProofDraftDtoActionEnum_record;
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const LmsQuizProofDraftDtoActionEnum withdraw =
      _$lmsQuizProofDraftDtoActionEnum_withdraw;

  static Serializer<LmsQuizProofDraftDtoActionEnum> get serializer =>
      _$lmsQuizProofDraftDtoActionEnumSerializer;

  const LmsQuizProofDraftDtoActionEnum._(String name) : super(name);

  static BuiltSet<LmsQuizProofDraftDtoActionEnum> get values =>
      _$lmsQuizProofDraftDtoActionEnumValues;
  static LmsQuizProofDraftDtoActionEnum valueOf(String name) =>
      _$lmsQuizProofDraftDtoActionEnumValueOf(name);
}

class LmsQuizProofDraftDtoProofKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'leakage_integrity_threat_model')
  static const LmsQuizProofDraftDtoProofKindEnum leakageIntegrityThreatModel =
      _$lmsQuizProofDraftDtoProofKindEnum_leakageIntegrityThreatModel;
  @BuiltValueEnumConst(wireName: r'authoritative_timing')
  static const LmsQuizProofDraftDtoProofKindEnum authoritativeTiming =
      _$lmsQuizProofDraftDtoProofKindEnum_authoritativeTiming;
  @BuiltValueEnumConst(wireName: r'bounded_attempt_package')
  static const LmsQuizProofDraftDtoProofKindEnum boundedAttemptPackage =
      _$lmsQuizProofDraftDtoProofKindEnum_boundedAttemptPackage;
  @BuiltValueEnumConst(wireName: r'anti_replay')
  static const LmsQuizProofDraftDtoProofKindEnum antiReplay =
      _$lmsQuizProofDraftDtoProofKindEnum_antiReplay;
  @BuiltValueEnumConst(wireName: r'crash_recovery')
  static const LmsQuizProofDraftDtoProofKindEnum crashRecovery =
      _$lmsQuizProofDraftDtoProofKindEnum_crashRecovery;
  @BuiltValueEnumConst(wireName: r'clock_tamper')
  static const LmsQuizProofDraftDtoProofKindEnum clockTamper =
      _$lmsQuizProofDraftDtoProofKindEnum_clockTamper;
  @BuiltValueEnumConst(wireName: r'reconciliation')
  static const LmsQuizProofDraftDtoProofKindEnum reconciliation =
      _$lmsQuizProofDraftDtoProofKindEnum_reconciliation;

  static Serializer<LmsQuizProofDraftDtoProofKindEnum> get serializer =>
      _$lmsQuizProofDraftDtoProofKindEnumSerializer;

  const LmsQuizProofDraftDtoProofKindEnum._(String name) : super(name);

  static BuiltSet<LmsQuizProofDraftDtoProofKindEnum> get values =>
      _$lmsQuizProofDraftDtoProofKindEnumValues;
  static LmsQuizProofDraftDtoProofKindEnum valueOf(String name) =>
      _$lmsQuizProofDraftDtoProofKindEnumValueOf(name);
}
