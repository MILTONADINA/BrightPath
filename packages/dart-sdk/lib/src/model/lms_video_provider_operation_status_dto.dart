//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_provider_operation_status_dto.g.dart';

/// LmsVideoProviderOperationStatusDto
///
/// Properties:
/// * [operation]
/// * [enabled] - True only when the signed release profile lists the operation and every input is present.
/// * [evidenceRecorded] - False when no evidence row exists (every input missing).
/// * [releaseProfileListed] - Whether the admitted signed release profile lists this operation.
/// * [killSwitchTripped]
/// * [missing] - Every missing approval input, in stable vocabulary order.
/// * [present]
@BuiltValue()
abstract class LmsVideoProviderOperationStatusDto
    implements
        Built<
          LmsVideoProviderOperationStatusDto,
          LmsVideoProviderOperationStatusDtoBuilder
        > {
  @BuiltValueField(wireName: r'operation')
  LmsVideoProviderOperationStatusDtoOperationEnum get operation;
  // enum operationEnum {  schedule,  join,  record,  };

  /// True only when the signed release profile lists the operation and every input is present.
  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  /// False when no evidence row exists (every input missing).
  @BuiltValueField(wireName: r'evidence_recorded')
  bool get evidenceRecorded;

  /// Whether the admitted signed release profile lists this operation.
  @BuiltValueField(wireName: r'release_profile_listed')
  bool get releaseProfileListed;

  @BuiltValueField(wireName: r'kill_switch_tripped')
  bool get killSwitchTripped;

  /// Every missing approval input, in stable vocabulary order.
  @BuiltValueField(wireName: r'missing')
  BuiltList<LmsVideoProviderOperationStatusDtoMissingEnum> get missing;
  // enum missingEnum {  release_profile,  provider,  account,  country,  age,  privacy,  accessibility,  credential_custody,  webhook_reconciliation,  outage,  residency_retention,  cost_owner,  kill_switch,  };

  @BuiltValueField(wireName: r'present')
  BuiltList<LmsVideoProviderOperationStatusDtoPresentEnum> get present;
  // enum presentEnum {  release_profile,  provider,  account,  country,  age,  privacy,  accessibility,  credential_custody,  webhook_reconciliation,  outage,  residency_retention,  cost_owner,  kill_switch,  };

  LmsVideoProviderOperationStatusDto._();

  factory LmsVideoProviderOperationStatusDto([
    void updates(LmsVideoProviderOperationStatusDtoBuilder b),
  ]) = _$LmsVideoProviderOperationStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoProviderOperationStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoProviderOperationStatusDto> get serializer =>
      _$LmsVideoProviderOperationStatusDtoSerializer();
}

class _$LmsVideoProviderOperationStatusDtoSerializer
    implements PrimitiveSerializer<LmsVideoProviderOperationStatusDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoProviderOperationStatusDto,
    _$LmsVideoProviderOperationStatusDto,
  ];

  @override
  final String wireName = r'LmsVideoProviderOperationStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoProviderOperationStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(
        LmsVideoProviderOperationStatusDtoOperationEnum,
      ),
    );
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    yield r'evidence_recorded';
    yield serializers.serialize(
      object.evidenceRecorded,
      specifiedType: const FullType(bool),
    );
    yield r'release_profile_listed';
    yield serializers.serialize(
      object.releaseProfileListed,
      specifiedType: const FullType(bool),
    );
    yield r'kill_switch_tripped';
    yield serializers.serialize(
      object.killSwitchTripped,
      specifiedType: const FullType(bool),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsVideoProviderOperationStatusDtoMissingEnum),
      ]),
    );
    yield r'present';
    yield serializers.serialize(
      object.present,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsVideoProviderOperationStatusDtoPresentEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoProviderOperationStatusDto object, {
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
    required LmsVideoProviderOperationStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoProviderOperationStatusDtoOperationEnum,
                    ),
                  )
                  as LmsVideoProviderOperationStatusDtoOperationEnum;
          result.operation = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'evidence_recorded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.evidenceRecorded = valueDes;
          break;
        case r'release_profile_listed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.releaseProfileListed = valueDes;
          break;
        case r'kill_switch_tripped':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.killSwitchTripped = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsVideoProviderOperationStatusDtoMissingEnum),
                    ]),
                  )
                  as BuiltList<LmsVideoProviderOperationStatusDtoMissingEnum>;
          result.missing.replace(valueDes);
          break;
        case r'present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsVideoProviderOperationStatusDtoPresentEnum),
                    ]),
                  )
                  as BuiltList<LmsVideoProviderOperationStatusDtoPresentEnum>;
          result.present.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoProviderOperationStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoProviderOperationStatusDtoBuilder();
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

class LmsVideoProviderOperationStatusDtoOperationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'schedule')
  static const LmsVideoProviderOperationStatusDtoOperationEnum schedule =
      _$lmsVideoProviderOperationStatusDtoOperationEnum_schedule;
  @BuiltValueEnumConst(wireName: r'join')
  static const LmsVideoProviderOperationStatusDtoOperationEnum join =
      _$lmsVideoProviderOperationStatusDtoOperationEnum_join;
  @BuiltValueEnumConst(wireName: r'record')
  static const LmsVideoProviderOperationStatusDtoOperationEnum record =
      _$lmsVideoProviderOperationStatusDtoOperationEnum_record;

  static Serializer<LmsVideoProviderOperationStatusDtoOperationEnum>
  get serializer => _$lmsVideoProviderOperationStatusDtoOperationEnumSerializer;

  const LmsVideoProviderOperationStatusDtoOperationEnum._(String name)
    : super(name);

  static BuiltSet<LmsVideoProviderOperationStatusDtoOperationEnum> get values =>
      _$lmsVideoProviderOperationStatusDtoOperationEnumValues;
  static LmsVideoProviderOperationStatusDtoOperationEnum valueOf(String name) =>
      _$lmsVideoProviderOperationStatusDtoOperationEnumValueOf(name);
}

class LmsVideoProviderOperationStatusDtoMissingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'release_profile')
  static const LmsVideoProviderOperationStatusDtoMissingEnum releaseProfile =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_releaseProfile;
  @BuiltValueEnumConst(wireName: r'provider')
  static const LmsVideoProviderOperationStatusDtoMissingEnum provider =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_provider;
  @BuiltValueEnumConst(wireName: r'account')
  static const LmsVideoProviderOperationStatusDtoMissingEnum account =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_account;
  @BuiltValueEnumConst(wireName: r'country')
  static const LmsVideoProviderOperationStatusDtoMissingEnum country =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_country;
  @BuiltValueEnumConst(wireName: r'age')
  static const LmsVideoProviderOperationStatusDtoMissingEnum age =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_age;
  @BuiltValueEnumConst(wireName: r'privacy')
  static const LmsVideoProviderOperationStatusDtoMissingEnum privacy =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_privacy;
  @BuiltValueEnumConst(wireName: r'accessibility')
  static const LmsVideoProviderOperationStatusDtoMissingEnum accessibility =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_accessibility;
  @BuiltValueEnumConst(wireName: r'credential_custody')
  static const LmsVideoProviderOperationStatusDtoMissingEnum credentialCustody =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_credentialCustody;
  @BuiltValueEnumConst(wireName: r'webhook_reconciliation')
  static const LmsVideoProviderOperationStatusDtoMissingEnum
  webhookReconciliation =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_webhookReconciliation;
  @BuiltValueEnumConst(wireName: r'outage')
  static const LmsVideoProviderOperationStatusDtoMissingEnum outage =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_outage;
  @BuiltValueEnumConst(wireName: r'residency_retention')
  static const LmsVideoProviderOperationStatusDtoMissingEnum
  residencyRetention =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_residencyRetention;
  @BuiltValueEnumConst(wireName: r'cost_owner')
  static const LmsVideoProviderOperationStatusDtoMissingEnum costOwner =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_costOwner;
  @BuiltValueEnumConst(wireName: r'kill_switch')
  static const LmsVideoProviderOperationStatusDtoMissingEnum killSwitch =
      _$lmsVideoProviderOperationStatusDtoMissingEnum_killSwitch;

  static Serializer<LmsVideoProviderOperationStatusDtoMissingEnum>
  get serializer => _$lmsVideoProviderOperationStatusDtoMissingEnumSerializer;

  const LmsVideoProviderOperationStatusDtoMissingEnum._(String name)
    : super(name);

  static BuiltSet<LmsVideoProviderOperationStatusDtoMissingEnum> get values =>
      _$lmsVideoProviderOperationStatusDtoMissingEnumValues;
  static LmsVideoProviderOperationStatusDtoMissingEnum valueOf(String name) =>
      _$lmsVideoProviderOperationStatusDtoMissingEnumValueOf(name);
}

class LmsVideoProviderOperationStatusDtoPresentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'release_profile')
  static const LmsVideoProviderOperationStatusDtoPresentEnum releaseProfile =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_releaseProfile;
  @BuiltValueEnumConst(wireName: r'provider')
  static const LmsVideoProviderOperationStatusDtoPresentEnum provider =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_provider;
  @BuiltValueEnumConst(wireName: r'account')
  static const LmsVideoProviderOperationStatusDtoPresentEnum account =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_account;
  @BuiltValueEnumConst(wireName: r'country')
  static const LmsVideoProviderOperationStatusDtoPresentEnum country =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_country;
  @BuiltValueEnumConst(wireName: r'age')
  static const LmsVideoProviderOperationStatusDtoPresentEnum age =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_age;
  @BuiltValueEnumConst(wireName: r'privacy')
  static const LmsVideoProviderOperationStatusDtoPresentEnum privacy =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_privacy;
  @BuiltValueEnumConst(wireName: r'accessibility')
  static const LmsVideoProviderOperationStatusDtoPresentEnum accessibility =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_accessibility;
  @BuiltValueEnumConst(wireName: r'credential_custody')
  static const LmsVideoProviderOperationStatusDtoPresentEnum credentialCustody =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_credentialCustody;
  @BuiltValueEnumConst(wireName: r'webhook_reconciliation')
  static const LmsVideoProviderOperationStatusDtoPresentEnum
  webhookReconciliation =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_webhookReconciliation;
  @BuiltValueEnumConst(wireName: r'outage')
  static const LmsVideoProviderOperationStatusDtoPresentEnum outage =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_outage;
  @BuiltValueEnumConst(wireName: r'residency_retention')
  static const LmsVideoProviderOperationStatusDtoPresentEnum
  residencyRetention =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_residencyRetention;
  @BuiltValueEnumConst(wireName: r'cost_owner')
  static const LmsVideoProviderOperationStatusDtoPresentEnum costOwner =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_costOwner;
  @BuiltValueEnumConst(wireName: r'kill_switch')
  static const LmsVideoProviderOperationStatusDtoPresentEnum killSwitch =
      _$lmsVideoProviderOperationStatusDtoPresentEnum_killSwitch;

  static Serializer<LmsVideoProviderOperationStatusDtoPresentEnum>
  get serializer => _$lmsVideoProviderOperationStatusDtoPresentEnumSerializer;

  const LmsVideoProviderOperationStatusDtoPresentEnum._(String name)
    : super(name);

  static BuiltSet<LmsVideoProviderOperationStatusDtoPresentEnum> get values =>
      _$lmsVideoProviderOperationStatusDtoPresentEnumValues;
  static LmsVideoProviderOperationStatusDtoPresentEnum valueOf(String name) =>
      _$lmsVideoProviderOperationStatusDtoPresentEnumValueOf(name);
}
