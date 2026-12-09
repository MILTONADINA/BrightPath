//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_audit_log_row_dto.g.dart';

/// SecurityAuditLogRowDto
///
/// Properties:
/// * [id]
/// * [assertionClass]
/// * [evidenceLabel]
/// * [clientAsserted] - True when the row is client-asserted telemetry, not an authoritative audit fact.
@BuiltValue()
abstract class SecurityAuditLogRowDto
    implements Built<SecurityAuditLogRowDto, SecurityAuditLogRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'assertion_class')
  SecurityAuditLogRowDtoAssertionClassEnum get assertionClass;
  // enum assertionClassEnum {  CLIENT_ASSERTED,  SERVER_AUTHORITATIVE,  };

  @BuiltValueField(wireName: r'evidence_label')
  SecurityAuditLogRowDtoEvidenceLabelEnum get evidenceLabel;
  // enum evidenceLabelEnum {  CLIENT_ASSERTED,  SERVER_AUTHORITATIVE,  };

  /// True when the row is client-asserted telemetry, not an authoritative audit fact.
  @BuiltValueField(wireName: r'client_asserted')
  bool get clientAsserted;

  SecurityAuditLogRowDto._();

  factory SecurityAuditLogRowDto([
    void updates(SecurityAuditLogRowDtoBuilder b),
  ]) = _$SecurityAuditLogRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityAuditLogRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityAuditLogRowDto> get serializer =>
      _$SecurityAuditLogRowDtoSerializer();
}

class _$SecurityAuditLogRowDtoSerializer
    implements PrimitiveSerializer<SecurityAuditLogRowDto> {
  @override
  final Iterable<Type> types = const [
    SecurityAuditLogRowDto,
    _$SecurityAuditLogRowDto,
  ];

  @override
  final String wireName = r'SecurityAuditLogRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityAuditLogRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'assertion_class';
    yield serializers.serialize(
      object.assertionClass,
      specifiedType: const FullType(SecurityAuditLogRowDtoAssertionClassEnum),
    );
    yield r'evidence_label';
    yield serializers.serialize(
      object.evidenceLabel,
      specifiedType: const FullType(SecurityAuditLogRowDtoEvidenceLabelEnum),
    );
    yield r'client_asserted';
    yield serializers.serialize(
      object.clientAsserted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityAuditLogRowDto object, {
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
    required SecurityAuditLogRowDtoBuilder result,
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
        case r'assertion_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityAuditLogRowDtoAssertionClassEnum,
                    ),
                  )
                  as SecurityAuditLogRowDtoAssertionClassEnum;
          result.assertionClass = valueDes;
          break;
        case r'evidence_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityAuditLogRowDtoEvidenceLabelEnum,
                    ),
                  )
                  as SecurityAuditLogRowDtoEvidenceLabelEnum;
          result.evidenceLabel = valueDes;
          break;
        case r'client_asserted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.clientAsserted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityAuditLogRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityAuditLogRowDtoBuilder();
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

class SecurityAuditLogRowDtoAssertionClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CLIENT_ASSERTED')
  static const SecurityAuditLogRowDtoAssertionClassEnum CLIENT_ASSERTED =
      _$securityAuditLogRowDtoAssertionClassEnum_CLIENT_ASSERTED;
  @BuiltValueEnumConst(wireName: r'SERVER_AUTHORITATIVE')
  static const SecurityAuditLogRowDtoAssertionClassEnum SERVER_AUTHORITATIVE =
      _$securityAuditLogRowDtoAssertionClassEnum_SERVER_AUTHORITATIVE;

  static Serializer<SecurityAuditLogRowDtoAssertionClassEnum> get serializer =>
      _$securityAuditLogRowDtoAssertionClassEnumSerializer;

  const SecurityAuditLogRowDtoAssertionClassEnum._(String name) : super(name);

  static BuiltSet<SecurityAuditLogRowDtoAssertionClassEnum> get values =>
      _$securityAuditLogRowDtoAssertionClassEnumValues;
  static SecurityAuditLogRowDtoAssertionClassEnum valueOf(String name) =>
      _$securityAuditLogRowDtoAssertionClassEnumValueOf(name);
}

class SecurityAuditLogRowDtoEvidenceLabelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CLIENT_ASSERTED')
  static const SecurityAuditLogRowDtoEvidenceLabelEnum CLIENT_ASSERTED =
      _$securityAuditLogRowDtoEvidenceLabelEnum_CLIENT_ASSERTED;
  @BuiltValueEnumConst(wireName: r'SERVER_AUTHORITATIVE')
  static const SecurityAuditLogRowDtoEvidenceLabelEnum SERVER_AUTHORITATIVE =
      _$securityAuditLogRowDtoEvidenceLabelEnum_SERVER_AUTHORITATIVE;

  static Serializer<SecurityAuditLogRowDtoEvidenceLabelEnum> get serializer =>
      _$securityAuditLogRowDtoEvidenceLabelEnumSerializer;

  const SecurityAuditLogRowDtoEvidenceLabelEnum._(String name) : super(name);

  static BuiltSet<SecurityAuditLogRowDtoEvidenceLabelEnum> get values =>
      _$securityAuditLogRowDtoEvidenceLabelEnumValues;
  static SecurityAuditLogRowDtoEvidenceLabelEnum valueOf(String name) =>
      _$securityAuditLogRowDtoEvidenceLabelEnumValueOf(name);
}
