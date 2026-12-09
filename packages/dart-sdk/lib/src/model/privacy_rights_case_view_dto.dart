//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_case_view_dto.g.dart';

/// PrivacyRightsCaseViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [caseType]
/// * [status]
/// * [intakeChannel]
/// * [requesterAuthority]
/// * [subjectRef]
/// * [intakeReason] - Reason the subject gave at intake (self-service)
/// * [jurisdictionPolicyVersion]
/// * [intakeAt]
/// * [identityVerifiedAt]
/// * [clockOriginAt]
/// * [deadlineAt]
/// * [decision]
/// * [decisionReason]
/// * [appealReason]
/// * [version]
/// * [createdAt]
/// * [updatedAt]
/// * [closedAt]
@BuiltValue()
abstract class PrivacyRightsCaseViewDto
    implements
        Built<PrivacyRightsCaseViewDto, PrivacyRightsCaseViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'case_type')
  PrivacyRightsCaseViewDtoCaseTypeEnum get caseType;
  // enum caseTypeEnum {  ACCESS,  PORTABILITY,  CORRECTION,  RESTRICTION,  OBJECTION,  ERASURE,  };

  @BuiltValueField(wireName: r'status')
  PrivacyRightsCaseViewDtoStatusEnum get status;
  // enum statusEnum {  RECEIVED,  IDENTITY_VERIFIED,  DECIDED,  FULFILLING,  CLOSED,  APPEALED,  };

  @BuiltValueField(wireName: r'intake_channel')
  PrivacyRightsCaseViewDtoIntakeChannelEnum get intakeChannel;
  // enum intakeChannelEnum {  SCHOOL_OFFICE,  WRITTEN_LETTER,  EMAIL,  PHONE,  ASSISTED_IN_PERSON,  SELF_SERVICE,  };

  @BuiltValueField(wireName: r'requester_authority')
  PrivacyRightsCaseViewDtoRequesterAuthorityEnum get requesterAuthority;
  // enum requesterAuthorityEnum {  SUBJECT,  REPRESENTATIVE,  CONTROLLER_INSTRUCTION,  UNRELATED,  UNVERIFIED,  };

  @BuiltValueField(wireName: r'subject_ref')
  String? get subjectRef;

  /// Reason the subject gave at intake (self-service)
  @BuiltValueField(wireName: r'intake_reason')
  String? get intakeReason;

  @BuiltValueField(wireName: r'jurisdiction_policy_version')
  String? get jurisdictionPolicyVersion;

  @BuiltValueField(wireName: r'intake_at')
  DateTime get intakeAt;

  @BuiltValueField(wireName: r'identity_verified_at')
  DateTime? get identityVerifiedAt;

  @BuiltValueField(wireName: r'clock_origin_at')
  DateTime? get clockOriginAt;

  @BuiltValueField(wireName: r'deadline_at')
  DateTime? get deadlineAt;

  @BuiltValueField(wireName: r'decision')
  PrivacyRightsCaseViewDtoDecisionEnum? get decision;
  // enum decisionEnum {  GRANTED,  PARTIAL,  DENIED,  };

  @BuiltValueField(wireName: r'decision_reason')
  String? get decisionReason;

  @BuiltValueField(wireName: r'appeal_reason')
  String? get appealReason;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'closed_at')
  DateTime? get closedAt;

  PrivacyRightsCaseViewDto._();

  factory PrivacyRightsCaseViewDto([
    void updates(PrivacyRightsCaseViewDtoBuilder b),
  ]) = _$PrivacyRightsCaseViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsCaseViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsCaseViewDto> get serializer =>
      _$PrivacyRightsCaseViewDtoSerializer();
}

class _$PrivacyRightsCaseViewDtoSerializer
    implements PrimitiveSerializer<PrivacyRightsCaseViewDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsCaseViewDto,
    _$PrivacyRightsCaseViewDto,
  ];

  @override
  final String wireName = r'PrivacyRightsCaseViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsCaseViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'case_type';
    yield serializers.serialize(
      object.caseType,
      specifiedType: const FullType(PrivacyRightsCaseViewDtoCaseTypeEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PrivacyRightsCaseViewDtoStatusEnum),
    );
    yield r'intake_channel';
    yield serializers.serialize(
      object.intakeChannel,
      specifiedType: const FullType(PrivacyRightsCaseViewDtoIntakeChannelEnum),
    );
    yield r'requester_authority';
    yield serializers.serialize(
      object.requesterAuthority,
      specifiedType: const FullType(
        PrivacyRightsCaseViewDtoRequesterAuthorityEnum,
      ),
    );
    yield r'subject_ref';
    yield object.subjectRef == null
        ? null
        : serializers.serialize(
            object.subjectRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'intake_reason';
    yield object.intakeReason == null
        ? null
        : serializers.serialize(
            object.intakeReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'jurisdiction_policy_version';
    yield object.jurisdictionPolicyVersion == null
        ? null
        : serializers.serialize(
            object.jurisdictionPolicyVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'intake_at';
    yield serializers.serialize(
      object.intakeAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'identity_verified_at';
    yield object.identityVerifiedAt == null
        ? null
        : serializers.serialize(
            object.identityVerifiedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'clock_origin_at';
    yield object.clockOriginAt == null
        ? null
        : serializers.serialize(
            object.clockOriginAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'deadline_at';
    yield object.deadlineAt == null
        ? null
        : serializers.serialize(
            object.deadlineAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'decision';
    yield object.decision == null
        ? null
        : serializers.serialize(
            object.decision,
            specifiedType: const FullType.nullable(
              PrivacyRightsCaseViewDtoDecisionEnum,
            ),
          );
    yield r'decision_reason';
    yield object.decisionReason == null
        ? null
        : serializers.serialize(
            object.decisionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_reason';
    yield object.appealReason == null
        ? null
        : serializers.serialize(
            object.appealReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'closed_at';
    yield object.closedAt == null
        ? null
        : serializers.serialize(
            object.closedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRightsCaseViewDto object, {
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
    required PrivacyRightsCaseViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'case_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsCaseViewDtoCaseTypeEnum,
                    ),
                  )
                  as PrivacyRightsCaseViewDtoCaseTypeEnum;
          result.caseType = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsCaseViewDtoStatusEnum,
                    ),
                  )
                  as PrivacyRightsCaseViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'intake_channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsCaseViewDtoIntakeChannelEnum,
                    ),
                  )
                  as PrivacyRightsCaseViewDtoIntakeChannelEnum;
          result.intakeChannel = valueDes;
          break;
        case r'requester_authority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsCaseViewDtoRequesterAuthorityEnum,
                    ),
                  )
                  as PrivacyRightsCaseViewDtoRequesterAuthorityEnum;
          result.requesterAuthority = valueDes;
          break;
        case r'subject_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectRef = valueDes;
          break;
        case r'intake_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.intakeReason = valueDes;
          break;
        case r'jurisdiction_policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.jurisdictionPolicyVersion = valueDes;
          break;
        case r'intake_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.intakeAt = valueDes;
          break;
        case r'identity_verified_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.identityVerifiedAt = valueDes;
          break;
        case r'clock_origin_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.clockOriginAt = valueDes;
          break;
        case r'deadline_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.deadlineAt = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      PrivacyRightsCaseViewDtoDecisionEnum,
                    ),
                  )
                  as PrivacyRightsCaseViewDtoDecisionEnum?;
          if (valueDes == null) continue;
          result.decision = valueDes;
          break;
        case r'decision_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionReason = valueDes;
          break;
        case r'appeal_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealReason = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'closed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.closedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRightsCaseViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsCaseViewDtoBuilder();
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

class PrivacyRightsCaseViewDtoCaseTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCESS')
  static const PrivacyRightsCaseViewDtoCaseTypeEnum ACCESS =
      _$privacyRightsCaseViewDtoCaseTypeEnum_ACCESS;
  @BuiltValueEnumConst(wireName: r'PORTABILITY')
  static const PrivacyRightsCaseViewDtoCaseTypeEnum PORTABILITY =
      _$privacyRightsCaseViewDtoCaseTypeEnum_PORTABILITY;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const PrivacyRightsCaseViewDtoCaseTypeEnum CORRECTION =
      _$privacyRightsCaseViewDtoCaseTypeEnum_CORRECTION;
  @BuiltValueEnumConst(wireName: r'RESTRICTION')
  static const PrivacyRightsCaseViewDtoCaseTypeEnum RESTRICTION =
      _$privacyRightsCaseViewDtoCaseTypeEnum_RESTRICTION;
  @BuiltValueEnumConst(wireName: r'OBJECTION')
  static const PrivacyRightsCaseViewDtoCaseTypeEnum OBJECTION =
      _$privacyRightsCaseViewDtoCaseTypeEnum_OBJECTION;
  @BuiltValueEnumConst(wireName: r'ERASURE')
  static const PrivacyRightsCaseViewDtoCaseTypeEnum ERASURE =
      _$privacyRightsCaseViewDtoCaseTypeEnum_ERASURE;

  static Serializer<PrivacyRightsCaseViewDtoCaseTypeEnum> get serializer =>
      _$privacyRightsCaseViewDtoCaseTypeEnumSerializer;

  const PrivacyRightsCaseViewDtoCaseTypeEnum._(String name) : super(name);

  static BuiltSet<PrivacyRightsCaseViewDtoCaseTypeEnum> get values =>
      _$privacyRightsCaseViewDtoCaseTypeEnumValues;
  static PrivacyRightsCaseViewDtoCaseTypeEnum valueOf(String name) =>
      _$privacyRightsCaseViewDtoCaseTypeEnumValueOf(name);
}

class PrivacyRightsCaseViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECEIVED')
  static const PrivacyRightsCaseViewDtoStatusEnum RECEIVED =
      _$privacyRightsCaseViewDtoStatusEnum_RECEIVED;
  @BuiltValueEnumConst(wireName: r'IDENTITY_VERIFIED')
  static const PrivacyRightsCaseViewDtoStatusEnum IDENTITY_VERIFIED =
      _$privacyRightsCaseViewDtoStatusEnum_IDENTITY_VERIFIED;
  @BuiltValueEnumConst(wireName: r'DECIDED')
  static const PrivacyRightsCaseViewDtoStatusEnum DECIDED =
      _$privacyRightsCaseViewDtoStatusEnum_DECIDED;
  @BuiltValueEnumConst(wireName: r'FULFILLING')
  static const PrivacyRightsCaseViewDtoStatusEnum FULFILLING =
      _$privacyRightsCaseViewDtoStatusEnum_FULFILLING;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const PrivacyRightsCaseViewDtoStatusEnum CLOSED =
      _$privacyRightsCaseViewDtoStatusEnum_CLOSED;
  @BuiltValueEnumConst(wireName: r'APPEALED')
  static const PrivacyRightsCaseViewDtoStatusEnum APPEALED =
      _$privacyRightsCaseViewDtoStatusEnum_APPEALED;

  static Serializer<PrivacyRightsCaseViewDtoStatusEnum> get serializer =>
      _$privacyRightsCaseViewDtoStatusEnumSerializer;

  const PrivacyRightsCaseViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PrivacyRightsCaseViewDtoStatusEnum> get values =>
      _$privacyRightsCaseViewDtoStatusEnumValues;
  static PrivacyRightsCaseViewDtoStatusEnum valueOf(String name) =>
      _$privacyRightsCaseViewDtoStatusEnumValueOf(name);
}

class PrivacyRightsCaseViewDtoIntakeChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL_OFFICE')
  static const PrivacyRightsCaseViewDtoIntakeChannelEnum SCHOOL_OFFICE =
      _$privacyRightsCaseViewDtoIntakeChannelEnum_SCHOOL_OFFICE;
  @BuiltValueEnumConst(wireName: r'WRITTEN_LETTER')
  static const PrivacyRightsCaseViewDtoIntakeChannelEnum WRITTEN_LETTER =
      _$privacyRightsCaseViewDtoIntakeChannelEnum_WRITTEN_LETTER;
  @BuiltValueEnumConst(wireName: r'EMAIL')
  static const PrivacyRightsCaseViewDtoIntakeChannelEnum EMAIL =
      _$privacyRightsCaseViewDtoIntakeChannelEnum_EMAIL;
  @BuiltValueEnumConst(wireName: r'PHONE')
  static const PrivacyRightsCaseViewDtoIntakeChannelEnum PHONE =
      _$privacyRightsCaseViewDtoIntakeChannelEnum_PHONE;
  @BuiltValueEnumConst(wireName: r'ASSISTED_IN_PERSON')
  static const PrivacyRightsCaseViewDtoIntakeChannelEnum ASSISTED_IN_PERSON =
      _$privacyRightsCaseViewDtoIntakeChannelEnum_ASSISTED_IN_PERSON;
  @BuiltValueEnumConst(wireName: r'SELF_SERVICE')
  static const PrivacyRightsCaseViewDtoIntakeChannelEnum SELF_SERVICE =
      _$privacyRightsCaseViewDtoIntakeChannelEnum_SELF_SERVICE;

  static Serializer<PrivacyRightsCaseViewDtoIntakeChannelEnum> get serializer =>
      _$privacyRightsCaseViewDtoIntakeChannelEnumSerializer;

  const PrivacyRightsCaseViewDtoIntakeChannelEnum._(String name) : super(name);

  static BuiltSet<PrivacyRightsCaseViewDtoIntakeChannelEnum> get values =>
      _$privacyRightsCaseViewDtoIntakeChannelEnumValues;
  static PrivacyRightsCaseViewDtoIntakeChannelEnum valueOf(String name) =>
      _$privacyRightsCaseViewDtoIntakeChannelEnumValueOf(name);
}

class PrivacyRightsCaseViewDtoRequesterAuthorityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUBJECT')
  static const PrivacyRightsCaseViewDtoRequesterAuthorityEnum SUBJECT =
      _$privacyRightsCaseViewDtoRequesterAuthorityEnum_SUBJECT;
  @BuiltValueEnumConst(wireName: r'REPRESENTATIVE')
  static const PrivacyRightsCaseViewDtoRequesterAuthorityEnum REPRESENTATIVE =
      _$privacyRightsCaseViewDtoRequesterAuthorityEnum_REPRESENTATIVE;
  @BuiltValueEnumConst(wireName: r'CONTROLLER_INSTRUCTION')
  static const PrivacyRightsCaseViewDtoRequesterAuthorityEnum
  CONTROLLER_INSTRUCTION =
      _$privacyRightsCaseViewDtoRequesterAuthorityEnum_CONTROLLER_INSTRUCTION;
  @BuiltValueEnumConst(wireName: r'UNRELATED')
  static const PrivacyRightsCaseViewDtoRequesterAuthorityEnum UNRELATED =
      _$privacyRightsCaseViewDtoRequesterAuthorityEnum_UNRELATED;
  @BuiltValueEnumConst(wireName: r'UNVERIFIED')
  static const PrivacyRightsCaseViewDtoRequesterAuthorityEnum UNVERIFIED =
      _$privacyRightsCaseViewDtoRequesterAuthorityEnum_UNVERIFIED;

  static Serializer<PrivacyRightsCaseViewDtoRequesterAuthorityEnum>
  get serializer => _$privacyRightsCaseViewDtoRequesterAuthorityEnumSerializer;

  const PrivacyRightsCaseViewDtoRequesterAuthorityEnum._(String name)
    : super(name);

  static BuiltSet<PrivacyRightsCaseViewDtoRequesterAuthorityEnum> get values =>
      _$privacyRightsCaseViewDtoRequesterAuthorityEnumValues;
  static PrivacyRightsCaseViewDtoRequesterAuthorityEnum valueOf(String name) =>
      _$privacyRightsCaseViewDtoRequesterAuthorityEnumValueOf(name);
}

class PrivacyRightsCaseViewDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'GRANTED')
  static const PrivacyRightsCaseViewDtoDecisionEnum GRANTED =
      _$privacyRightsCaseViewDtoDecisionEnum_GRANTED;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const PrivacyRightsCaseViewDtoDecisionEnum PARTIAL =
      _$privacyRightsCaseViewDtoDecisionEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'DENIED')
  static const PrivacyRightsCaseViewDtoDecisionEnum DENIED =
      _$privacyRightsCaseViewDtoDecisionEnum_DENIED;

  static Serializer<PrivacyRightsCaseViewDtoDecisionEnum> get serializer =>
      _$privacyRightsCaseViewDtoDecisionEnumSerializer;

  const PrivacyRightsCaseViewDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<PrivacyRightsCaseViewDtoDecisionEnum> get values =>
      _$privacyRightsCaseViewDtoDecisionEnumValues;
  static PrivacyRightsCaseViewDtoDecisionEnum valueOf(String name) =>
      _$privacyRightsCaseViewDtoDecisionEnumValueOf(name);
}
