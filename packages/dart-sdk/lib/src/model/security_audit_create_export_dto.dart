//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_audit_create_export_dto.g.dart';

/// SecurityAuditCreateExportDto
///
/// Properties:
/// * [tenantId] - Target tenant; only a support principal under an exceptional grant supplies it. A tenant principal always acts in its session tenant.
/// * [intentId] - Durable idempotency key for this export intent
/// * [purpose]
/// * [purposeReference] - Case, retention or legal-hold reference
/// * [organizationId] - Leaf school (ADR-006). Omit for a tenant-wide export, which needs tenant-wide authority.
/// * [windowStart]
/// * [windowEnd]
/// * [recipient] - Confirmed recipient of the evidence
/// * [destination] - Confirmed destination of the evidence
/// * [irreversibleDisclosureAcknowledged] - The caller confirmed the irreversible-disclosure warning. Must be true.
@BuiltValue()
abstract class SecurityAuditCreateExportDto
    implements
        Built<
          SecurityAuditCreateExportDto,
          SecurityAuditCreateExportDtoBuilder
        > {
  /// Target tenant; only a support principal under an exceptional grant supplies it. A tenant principal always acts in its session tenant.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Durable idempotency key for this export intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  SecurityAuditCreateExportDtoPurposeEnum get purpose;
  // enum purposeEnum {  RETENTION,  LEGAL_HOLD,  };

  /// Case, retention or legal-hold reference
  @BuiltValueField(wireName: r'purpose_reference')
  String get purposeReference;

  /// Leaf school (ADR-006). Omit for a tenant-wide export, which needs tenant-wide authority.
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  /// Confirmed recipient of the evidence
  @BuiltValueField(wireName: r'recipient')
  String get recipient;

  /// Confirmed destination of the evidence
  @BuiltValueField(wireName: r'destination')
  String get destination;

  /// The caller confirmed the irreversible-disclosure warning. Must be true.
  @BuiltValueField(wireName: r'irreversible_disclosure_acknowledged')
  bool get irreversibleDisclosureAcknowledged;

  SecurityAuditCreateExportDto._();

  factory SecurityAuditCreateExportDto([
    void updates(SecurityAuditCreateExportDtoBuilder b),
  ]) = _$SecurityAuditCreateExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityAuditCreateExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityAuditCreateExportDto> get serializer =>
      _$SecurityAuditCreateExportDtoSerializer();
}

class _$SecurityAuditCreateExportDtoSerializer
    implements PrimitiveSerializer<SecurityAuditCreateExportDto> {
  @override
  final Iterable<Type> types = const [
    SecurityAuditCreateExportDto,
    _$SecurityAuditCreateExportDto,
  ];

  @override
  final String wireName = r'SecurityAuditCreateExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityAuditCreateExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(SecurityAuditCreateExportDtoPurposeEnum),
    );
    yield r'purpose_reference';
    yield serializers.serialize(
      object.purposeReference,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'window_start';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'recipient';
    yield serializers.serialize(
      object.recipient,
      specifiedType: const FullType(String),
    );
    yield r'destination';
    yield serializers.serialize(
      object.destination,
      specifiedType: const FullType(String),
    );
    yield r'irreversible_disclosure_acknowledged';
    yield serializers.serialize(
      object.irreversibleDisclosureAcknowledged,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityAuditCreateExportDto object, {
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
    required SecurityAuditCreateExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityAuditCreateExportDtoPurposeEnum,
                    ),
                  )
                  as SecurityAuditCreateExportDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'purpose_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeReference = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'window_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'recipient':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipient = valueDes;
          break;
        case r'destination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destination = valueDes;
          break;
        case r'irreversible_disclosure_acknowledged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.irreversibleDisclosureAcknowledged = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityAuditCreateExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityAuditCreateExportDtoBuilder();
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

class SecurityAuditCreateExportDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RETENTION')
  static const SecurityAuditCreateExportDtoPurposeEnum RETENTION =
      _$securityAuditCreateExportDtoPurposeEnum_RETENTION;
  @BuiltValueEnumConst(wireName: r'LEGAL_HOLD')
  static const SecurityAuditCreateExportDtoPurposeEnum LEGAL_HOLD =
      _$securityAuditCreateExportDtoPurposeEnum_LEGAL_HOLD;

  static Serializer<SecurityAuditCreateExportDtoPurposeEnum> get serializer =>
      _$securityAuditCreateExportDtoPurposeEnumSerializer;

  const SecurityAuditCreateExportDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<SecurityAuditCreateExportDtoPurposeEnum> get values =>
      _$securityAuditCreateExportDtoPurposeEnumValues;
  static SecurityAuditCreateExportDtoPurposeEnum valueOf(String name) =>
      _$securityAuditCreateExportDtoPurposeEnumValueOf(name);
}
