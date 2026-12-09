//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_audit_request_grant_dto.g.dart';

/// SecurityAuditRequestGrantDto
///
/// Properties:
/// * [intentId]
/// * [tenantId] - Tenant the exceptional disclosure covers
/// * [granteeId] - Support principal who would receive the grant
/// * [purpose]
/// * [purposeReference]
/// * [durationMinutes] - Grant lifetime in minutes (O-05-2)
@BuiltValue()
abstract class SecurityAuditRequestGrantDto
    implements
        Built<
          SecurityAuditRequestGrantDto,
          SecurityAuditRequestGrantDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Tenant the exceptional disclosure covers
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Support principal who would receive the grant
  @BuiltValueField(wireName: r'grantee_id')
  String get granteeId;

  @BuiltValueField(wireName: r'purpose')
  SecurityAuditRequestGrantDtoPurposeEnum get purpose;
  // enum purposeEnum {  INCIDENT_INVESTIGATION,  LEGAL_HOLD,  RIGHTS_REQUEST,  };

  @BuiltValueField(wireName: r'purpose_reference')
  String get purposeReference;

  /// Grant lifetime in minutes (O-05-2)
  @BuiltValueField(wireName: r'duration_minutes')
  num get durationMinutes;

  SecurityAuditRequestGrantDto._();

  factory SecurityAuditRequestGrantDto([
    void updates(SecurityAuditRequestGrantDtoBuilder b),
  ]) = _$SecurityAuditRequestGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityAuditRequestGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityAuditRequestGrantDto> get serializer =>
      _$SecurityAuditRequestGrantDtoSerializer();
}

class _$SecurityAuditRequestGrantDtoSerializer
    implements PrimitiveSerializer<SecurityAuditRequestGrantDto> {
  @override
  final Iterable<Type> types = const [
    SecurityAuditRequestGrantDto,
    _$SecurityAuditRequestGrantDto,
  ];

  @override
  final String wireName = r'SecurityAuditRequestGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityAuditRequestGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'grantee_id';
    yield serializers.serialize(
      object.granteeId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(SecurityAuditRequestGrantDtoPurposeEnum),
    );
    yield r'purpose_reference';
    yield serializers.serialize(
      object.purposeReference,
      specifiedType: const FullType(String),
    );
    yield r'duration_minutes';
    yield serializers.serialize(
      object.durationMinutes,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityAuditRequestGrantDto object, {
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
    required SecurityAuditRequestGrantDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'grantee_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.granteeId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityAuditRequestGrantDtoPurposeEnum,
                    ),
                  )
                  as SecurityAuditRequestGrantDtoPurposeEnum;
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
        case r'duration_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationMinutes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityAuditRequestGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityAuditRequestGrantDtoBuilder();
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

class SecurityAuditRequestGrantDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'INCIDENT_INVESTIGATION')
  static const SecurityAuditRequestGrantDtoPurposeEnum INCIDENT_INVESTIGATION =
      _$securityAuditRequestGrantDtoPurposeEnum_INCIDENT_INVESTIGATION;
  @BuiltValueEnumConst(wireName: r'LEGAL_HOLD')
  static const SecurityAuditRequestGrantDtoPurposeEnum LEGAL_HOLD =
      _$securityAuditRequestGrantDtoPurposeEnum_LEGAL_HOLD;
  @BuiltValueEnumConst(wireName: r'RIGHTS_REQUEST')
  static const SecurityAuditRequestGrantDtoPurposeEnum RIGHTS_REQUEST =
      _$securityAuditRequestGrantDtoPurposeEnum_RIGHTS_REQUEST;

  static Serializer<SecurityAuditRequestGrantDtoPurposeEnum> get serializer =>
      _$securityAuditRequestGrantDtoPurposeEnumSerializer;

  const SecurityAuditRequestGrantDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<SecurityAuditRequestGrantDtoPurposeEnum> get values =>
      _$securityAuditRequestGrantDtoPurposeEnumValues;
  static SecurityAuditRequestGrantDtoPurposeEnum valueOf(String name) =>
      _$securityAuditRequestGrantDtoPurposeEnumValueOf(name);
}
