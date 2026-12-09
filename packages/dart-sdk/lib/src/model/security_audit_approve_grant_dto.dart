//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_audit_approve_grant_dto.g.dart';

/// SecurityAuditApproveGrantDto
///
/// Properties:
/// * [tenantId]
@BuiltValue()
abstract class SecurityAuditApproveGrantDto
    implements
        Built<
          SecurityAuditApproveGrantDto,
          SecurityAuditApproveGrantDtoBuilder
        > {
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  SecurityAuditApproveGrantDto._();

  factory SecurityAuditApproveGrantDto([
    void updates(SecurityAuditApproveGrantDtoBuilder b),
  ]) = _$SecurityAuditApproveGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityAuditApproveGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityAuditApproveGrantDto> get serializer =>
      _$SecurityAuditApproveGrantDtoSerializer();
}

class _$SecurityAuditApproveGrantDtoSerializer
    implements PrimitiveSerializer<SecurityAuditApproveGrantDto> {
  @override
  final Iterable<Type> types = const [
    SecurityAuditApproveGrantDto,
    _$SecurityAuditApproveGrantDto,
  ];

  @override
  final String wireName = r'SecurityAuditApproveGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityAuditApproveGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityAuditApproveGrantDto object, {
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
    required SecurityAuditApproveGrantDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityAuditApproveGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityAuditApproveGrantDtoBuilder();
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
