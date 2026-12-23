//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_wire_prerequisite_view_dto.g.dart';

/// AlumniWirePrerequisiteViewDto
///
/// Properties:
/// * [id]
/// * [countryCode]
/// * [currency]
/// * [accountOwnershipRef]
/// * [complianceRef]
/// * [feesFxRef]
/// * [callbackReconciliationRef]
/// * [refundRecoveryRef]
/// * [verifiedAt]
/// * [validUntil]
/// * [policyVersionRef]
/// * [reason]
/// * [supersedesId]
/// * [draftedBy]
/// * [state]
/// * [version]
/// * [inForce]
@BuiltValue()
abstract class AlumniWirePrerequisiteViewDto
    implements
        Built<AlumniWirePrerequisiteViewDto,
            AlumniWirePrerequisiteViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'country_code')
  String? get countryCode;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'account_ownership_ref')
  String? get accountOwnershipRef;

  @BuiltValueField(wireName: r'compliance_ref')
  String? get complianceRef;

  @BuiltValueField(wireName: r'fees_fx_ref')
  String? get feesFxRef;

  @BuiltValueField(wireName: r'callback_reconciliation_ref')
  String? get callbackReconciliationRef;

  @BuiltValueField(wireName: r'refund_recovery_ref')
  String? get refundRecoveryRef;

  @BuiltValueField(wireName: r'verified_at')
  DateTime? get verifiedAt;

  @BuiltValueField(wireName: r'valid_until')
  DateTime? get validUntil;

  @BuiltValueField(wireName: r'policy_version_ref')
  String get policyVersionRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'state')
  AlumniWirePrerequisiteViewDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  PUBLISHED,  };

  @BuiltValueField(wireName: r'version')
  num? get version;

  @BuiltValueField(wireName: r'in_force')
  bool get inForce;

  AlumniWirePrerequisiteViewDto._();

  factory AlumniWirePrerequisiteViewDto(
          [void updates(AlumniWirePrerequisiteViewDtoBuilder b)]) =
      _$AlumniWirePrerequisiteViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniWirePrerequisiteViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniWirePrerequisiteViewDto> get serializer =>
      _$AlumniWirePrerequisiteViewDtoSerializer();
}

class _$AlumniWirePrerequisiteViewDtoSerializer
    implements PrimitiveSerializer<AlumniWirePrerequisiteViewDto> {
  @override
  final Iterable<Type> types = const [
    AlumniWirePrerequisiteViewDto,
    _$AlumniWirePrerequisiteViewDto
  ];

  @override
  final String wireName = r'AlumniWirePrerequisiteViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniWirePrerequisiteViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.countryCode != null) {
      yield r'country_code';
      yield serializers.serialize(
        object.countryCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.accountOwnershipRef != null) {
      yield r'account_ownership_ref';
      yield serializers.serialize(
        object.accountOwnershipRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.complianceRef != null) {
      yield r'compliance_ref';
      yield serializers.serialize(
        object.complianceRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.feesFxRef != null) {
      yield r'fees_fx_ref';
      yield serializers.serialize(
        object.feesFxRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.callbackReconciliationRef != null) {
      yield r'callback_reconciliation_ref';
      yield serializers.serialize(
        object.callbackReconciliationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.refundRecoveryRef != null) {
      yield r'refund_recovery_ref';
      yield serializers.serialize(
        object.refundRecoveryRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.verifiedAt != null) {
      yield r'verified_at';
      yield serializers.serialize(
        object.verifiedAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.validUntil != null) {
      yield r'valid_until';
      yield serializers.serialize(
        object.validUntil,
        specifiedType: const FullType(DateTime),
      );
    }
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
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AlumniWirePrerequisiteViewDtoStateEnum),
    );
    yield r'version';
    yield object.version == null
        ? null
        : serializers.serialize(
            object.version,
            specifiedType: const FullType.nullable(num),
          );
    yield r'in_force';
    yield serializers.serialize(
      object.inForce,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniWirePrerequisiteViewDto object, {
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
    required AlumniWirePrerequisiteViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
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
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AlumniWirePrerequisiteViewDtoStateEnum),
          ) as AlumniWirePrerequisiteViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.version = valueDes;
          break;
        case r'in_force':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.inForce = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniWirePrerequisiteViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniWirePrerequisiteViewDtoBuilder();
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

class AlumniWirePrerequisiteViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const AlumniWirePrerequisiteViewDtoStateEnum DRAFT =
      _$alumniWirePrerequisiteViewDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const AlumniWirePrerequisiteViewDtoStateEnum PUBLISHED =
      _$alumniWirePrerequisiteViewDtoStateEnum_PUBLISHED;

  static Serializer<AlumniWirePrerequisiteViewDtoStateEnum> get serializer =>
      _$alumniWirePrerequisiteViewDtoStateEnumSerializer;

  const AlumniWirePrerequisiteViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlumniWirePrerequisiteViewDtoStateEnum> get values =>
      _$alumniWirePrerequisiteViewDtoStateEnumValues;
  static AlumniWirePrerequisiteViewDtoStateEnum valueOf(String name) =>
      _$alumniWirePrerequisiteViewDtoStateEnumValueOf(name);
}
