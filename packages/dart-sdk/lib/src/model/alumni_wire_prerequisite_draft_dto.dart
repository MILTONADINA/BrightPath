//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_wire_prerequisite_draft_dto.g.dart';

/// AlumniWirePrerequisiteDraftDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One intent per draft
/// * [countryCode] - ISO 3166-1 alpha-2
/// * [currency] - ISO 4217 code
/// * [accountOwnershipRef]
/// * [complianceRef]
/// * [feesFxRef]
/// * [callbackReconciliationRef]
/// * [refundRecoveryRef]
/// * [verifiedAt]
/// * [validUntil]
/// * [policyVersionRef]
/// * [reason]
/// * [supersedesId] - The version in force this one corrects
@BuiltValue()
abstract class AlumniWirePrerequisiteDraftDto
    implements
        Built<AlumniWirePrerequisiteDraftDto,
            AlumniWirePrerequisiteDraftDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One intent per draft
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ISO 3166-1 alpha-2
  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  /// ISO 4217 code
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'account_ownership_ref')
  String get accountOwnershipRef;

  @BuiltValueField(wireName: r'compliance_ref')
  String get complianceRef;

  @BuiltValueField(wireName: r'fees_fx_ref')
  String get feesFxRef;

  @BuiltValueField(wireName: r'callback_reconciliation_ref')
  String get callbackReconciliationRef;

  @BuiltValueField(wireName: r'refund_recovery_ref')
  String get refundRecoveryRef;

  @BuiltValueField(wireName: r'verified_at')
  DateTime get verifiedAt;

  @BuiltValueField(wireName: r'valid_until')
  DateTime get validUntil;

  @BuiltValueField(wireName: r'policy_version_ref')
  String get policyVersionRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The version in force this one corrects
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  AlumniWirePrerequisiteDraftDto._();

  factory AlumniWirePrerequisiteDraftDto(
          [void updates(AlumniWirePrerequisiteDraftDtoBuilder b)]) =
      _$AlumniWirePrerequisiteDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniWirePrerequisiteDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniWirePrerequisiteDraftDto> get serializer =>
      _$AlumniWirePrerequisiteDraftDtoSerializer();
}

class _$AlumniWirePrerequisiteDraftDtoSerializer
    implements PrimitiveSerializer<AlumniWirePrerequisiteDraftDto> {
  @override
  final Iterable<Type> types = const [
    AlumniWirePrerequisiteDraftDto,
    _$AlumniWirePrerequisiteDraftDto
  ];

  @override
  final String wireName = r'AlumniWirePrerequisiteDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniWirePrerequisiteDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'account_ownership_ref';
    yield serializers.serialize(
      object.accountOwnershipRef,
      specifiedType: const FullType(String),
    );
    yield r'compliance_ref';
    yield serializers.serialize(
      object.complianceRef,
      specifiedType: const FullType(String),
    );
    yield r'fees_fx_ref';
    yield serializers.serialize(
      object.feesFxRef,
      specifiedType: const FullType(String),
    );
    yield r'callback_reconciliation_ref';
    yield serializers.serialize(
      object.callbackReconciliationRef,
      specifiedType: const FullType(String),
    );
    yield r'refund_recovery_ref';
    yield serializers.serialize(
      object.refundRecoveryRef,
      specifiedType: const FullType(String),
    );
    yield r'verified_at';
    yield serializers.serialize(
      object.verifiedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_until';
    yield serializers.serialize(
      object.validUntil,
      specifiedType: const FullType(DateTime),
    );
    yield r'policy_version_ref';
    yield serializers.serialize(
      object.policyVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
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
    AlumniWirePrerequisiteDraftDto object, {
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
    required AlumniWirePrerequisiteDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'country_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.countryCode = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'account_ownership_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.accountOwnershipRef = valueDes;
          break;
        case r'compliance_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.complianceRef = valueDes;
          break;
        case r'fees_fx_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.feesFxRef = valueDes;
          break;
        case r'callback_reconciliation_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.callbackReconciliationRef = valueDes;
          break;
        case r'refund_recovery_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.refundRecoveryRef = valueDes;
          break;
        case r'verified_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.verifiedAt = valueDes;
          break;
        case r'valid_until':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validUntil = valueDes;
          break;
        case r'policy_version_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersionRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  AlumniWirePrerequisiteDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniWirePrerequisiteDraftDtoBuilder();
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
