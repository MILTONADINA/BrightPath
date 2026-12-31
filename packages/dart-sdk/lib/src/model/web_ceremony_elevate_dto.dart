//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_elevate_dto.g.dart';

/// WebCeremonyElevateDto
///
/// Properties:
/// * [boundOperation] - Exact operation approved by this pre-profile elevation request.
/// * [purpose]
/// * [password]
/// * [factorRef] - Opaque reference of the active factor used.
/// * [code]
/// * [idempotencyKey] - Required for PLATFORM_RELEASE_CONTROL; also accepted for first-school PLATFORM_TENANT_LIFECYCLE only: idempotency key of the one authorized operation.
/// * [evidenceDigest] - Required for PLATFORM_RELEASE_CONTROL; also accepted for first-school PLATFORM_TENANT_LIFECYCLE only: evidence digest of the one authorized operation.
@BuiltValue()
abstract class WebCeremonyElevateDto
    implements Built<WebCeremonyElevateDto, WebCeremonyElevateDtoBuilder> {
  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueField(wireName: r'bound_operation')
  WebCeremonyElevateDtoBoundOperationEnum? get boundOperation;
  // enum boundOperationEnum {  control-plane:release-authority.admit-artifact,  control-plane:release-authority.admit-profile,  control-plane:release-authority.transition,  control-plane:release-authority.recover,  control-plane:release-authority.lookup,  control-plane:platform.tenant.provision,  control-plane:release-authority.change-cohort,  identity.platform_administrator.invitation_issue,  };

  @BuiltValueField(wireName: r'purpose')
  WebCeremonyElevateDtoPurposeEnum get purpose;
  // enum purposeEnum {  ROLE_GRANT,  FACTOR_CHANGE,  TENANT_LIFECYCLE,  SCHOOL_DUTY,  PLATFORM_ROLE_GRANT,  PLATFORM_TENANT_LIFECYCLE,  PLATFORM_RELEASE_CONTROL,  };

  @BuiltValueField(wireName: r'password')
  String get password;

  /// Opaque reference of the active factor used.
  @BuiltValueField(wireName: r'factor_ref')
  String get factorRef;

  @BuiltValueField(wireName: r'code')
  String get code;

  /// Required for PLATFORM_RELEASE_CONTROL; also accepted for first-school PLATFORM_TENANT_LIFECYCLE only: idempotency key of the one authorized operation.
  @BuiltValueField(wireName: r'idempotency_key')
  String? get idempotencyKey;

  /// Required for PLATFORM_RELEASE_CONTROL; also accepted for first-school PLATFORM_TENANT_LIFECYCLE only: evidence digest of the one authorized operation.
  @BuiltValueField(wireName: r'evidence_digest')
  String? get evidenceDigest;

  WebCeremonyElevateDto._();

  factory WebCeremonyElevateDto(
      [void updates(WebCeremonyElevateDtoBuilder b)]) = _$WebCeremonyElevateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyElevateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyElevateDto> get serializer =>
      _$WebCeremonyElevateDtoSerializer();
}

class _$WebCeremonyElevateDtoSerializer
    implements PrimitiveSerializer<WebCeremonyElevateDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyElevateDto,
    _$WebCeremonyElevateDto
  ];

  @override
  final String wireName = r'WebCeremonyElevateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyElevateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.boundOperation != null) {
      yield r'bound_operation';
      yield serializers.serialize(
        object.boundOperation,
        specifiedType: const FullType(WebCeremonyElevateDtoBoundOperationEnum),
      );
    }
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(WebCeremonyElevateDtoPurposeEnum),
    );
    yield r'password';
    yield serializers.serialize(
      object.password,
      specifiedType: const FullType(String),
    );
    yield r'factor_ref';
    yield serializers.serialize(
      object.factorRef,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    if (object.idempotencyKey != null) {
      yield r'idempotency_key';
      yield serializers.serialize(
        object.idempotencyKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceDigest != null) {
      yield r'evidence_digest';
      yield serializers.serialize(
        object.evidenceDigest,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyElevateDto object, {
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
    required WebCeremonyElevateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'bound_operation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(WebCeremonyElevateDtoBoundOperationEnum),
          ) as WebCeremonyElevateDtoBoundOperationEnum;
          result.boundOperation = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(WebCeremonyElevateDtoPurposeEnum),
          ) as WebCeremonyElevateDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'password':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.password = valueDes;
          break;
        case r'factor_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.factorRef = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'idempotency_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.idempotencyKey = valueDes;
          break;
        case r'evidence_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyElevateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyElevateDtoBuilder();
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

class WebCeremonyElevateDtoBoundOperationEnum extends EnumClass {
  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueEnumConst(
      wireName: r'control-plane:release-authority.admit-artifact')
  static const WebCeremonyElevateDtoBoundOperationEnum
      controlPlaneColonReleaseAuthorityPeriodAdmitArtifact =
      _$webCeremonyElevateDtoBoundOperationEnum_controlPlaneColonReleaseAuthorityPeriodAdmitArtifact;

  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueEnumConst(
      wireName: r'control-plane:release-authority.admit-profile')
  static const WebCeremonyElevateDtoBoundOperationEnum
      controlPlaneColonReleaseAuthorityPeriodAdmitProfile =
      _$webCeremonyElevateDtoBoundOperationEnum_controlPlaneColonReleaseAuthorityPeriodAdmitProfile;

  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueEnumConst(wireName: r'control-plane:release-authority.transition')
  static const WebCeremonyElevateDtoBoundOperationEnum
      controlPlaneColonReleaseAuthorityPeriodTransition =
      _$webCeremonyElevateDtoBoundOperationEnum_controlPlaneColonReleaseAuthorityPeriodTransition;

  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueEnumConst(wireName: r'control-plane:release-authority.recover')
  static const WebCeremonyElevateDtoBoundOperationEnum
      controlPlaneColonReleaseAuthorityPeriodRecover =
      _$webCeremonyElevateDtoBoundOperationEnum_controlPlaneColonReleaseAuthorityPeriodRecover;

  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueEnumConst(wireName: r'control-plane:release-authority.lookup')
  static const WebCeremonyElevateDtoBoundOperationEnum
      controlPlaneColonReleaseAuthorityPeriodLookup =
      _$webCeremonyElevateDtoBoundOperationEnum_controlPlaneColonReleaseAuthorityPeriodLookup;

  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueEnumConst(wireName: r'control-plane:platform.tenant.provision')
  static const WebCeremonyElevateDtoBoundOperationEnum
      controlPlaneColonPlatformPeriodTenantPeriodProvision =
      _$webCeremonyElevateDtoBoundOperationEnum_controlPlaneColonPlatformPeriodTenantPeriodProvision;

  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueEnumConst(
      wireName: r'control-plane:release-authority.change-cohort')
  static const WebCeremonyElevateDtoBoundOperationEnum
      controlPlaneColonReleaseAuthorityPeriodChangeCohort =
      _$webCeremonyElevateDtoBoundOperationEnum_controlPlaneColonReleaseAuthorityPeriodChangeCohort;

  /// Exact operation approved by this pre-profile elevation request.
  @BuiltValueEnumConst(
      wireName: r'identity.platform_administrator.invitation_issue')
  static const WebCeremonyElevateDtoBoundOperationEnum
      identityPeriodPlatformAdministratorPeriodInvitationIssue =
      _$webCeremonyElevateDtoBoundOperationEnum_identityPeriodPlatformAdministratorPeriodInvitationIssue;

  static Serializer<WebCeremonyElevateDtoBoundOperationEnum> get serializer =>
      _$webCeremonyElevateDtoBoundOperationEnumSerializer;

  const WebCeremonyElevateDtoBoundOperationEnum._(String name) : super(name);

  static BuiltSet<WebCeremonyElevateDtoBoundOperationEnum> get values =>
      _$webCeremonyElevateDtoBoundOperationEnumValues;
  static WebCeremonyElevateDtoBoundOperationEnum valueOf(String name) =>
      _$webCeremonyElevateDtoBoundOperationEnumValueOf(name);
}

class WebCeremonyElevateDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ROLE_GRANT')
  static const WebCeremonyElevateDtoPurposeEnum ROLE_GRANT =
      _$webCeremonyElevateDtoPurposeEnum_ROLE_GRANT;
  @BuiltValueEnumConst(wireName: r'FACTOR_CHANGE')
  static const WebCeremonyElevateDtoPurposeEnum FACTOR_CHANGE =
      _$webCeremonyElevateDtoPurposeEnum_FACTOR_CHANGE;
  @BuiltValueEnumConst(wireName: r'TENANT_LIFECYCLE')
  static const WebCeremonyElevateDtoPurposeEnum TENANT_LIFECYCLE =
      _$webCeremonyElevateDtoPurposeEnum_TENANT_LIFECYCLE;
  @BuiltValueEnumConst(wireName: r'SCHOOL_DUTY')
  static const WebCeremonyElevateDtoPurposeEnum SCHOOL_DUTY =
      _$webCeremonyElevateDtoPurposeEnum_SCHOOL_DUTY;
  @BuiltValueEnumConst(wireName: r'PLATFORM_ROLE_GRANT')
  static const WebCeremonyElevateDtoPurposeEnum PLATFORM_ROLE_GRANT =
      _$webCeremonyElevateDtoPurposeEnum_PLATFORM_ROLE_GRANT;
  @BuiltValueEnumConst(wireName: r'PLATFORM_TENANT_LIFECYCLE')
  static const WebCeremonyElevateDtoPurposeEnum PLATFORM_TENANT_LIFECYCLE =
      _$webCeremonyElevateDtoPurposeEnum_PLATFORM_TENANT_LIFECYCLE;
  @BuiltValueEnumConst(wireName: r'PLATFORM_RELEASE_CONTROL')
  static const WebCeremonyElevateDtoPurposeEnum PLATFORM_RELEASE_CONTROL =
      _$webCeremonyElevateDtoPurposeEnum_PLATFORM_RELEASE_CONTROL;

  static Serializer<WebCeremonyElevateDtoPurposeEnum> get serializer =>
      _$webCeremonyElevateDtoPurposeEnumSerializer;

  const WebCeremonyElevateDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<WebCeremonyElevateDtoPurposeEnum> get values =>
      _$webCeremonyElevateDtoPurposeEnumValues;
  static WebCeremonyElevateDtoPurposeEnum valueOf(String name) =>
      _$webCeremonyElevateDtoPurposeEnumValueOf(name);
}
