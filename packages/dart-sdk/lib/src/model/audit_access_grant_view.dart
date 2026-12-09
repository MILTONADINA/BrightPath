//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_access_grant_view.g.dart';

/// AuditAccessGrantView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [granteeId]
/// * [purpose]
/// * [status]
/// * [requestedAt]
/// * [approvedAt]
/// * [expiresAt]
/// * [revokedAt]
@BuiltValue()
abstract class AuditAccessGrantView
    implements Built<AuditAccessGrantView, AuditAccessGrantViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'grantee_id')
  String get granteeId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'status')
  AuditAccessGrantViewStatusEnum get status;
  // enum statusEnum {  PENDING_APPROVAL,  ACTIVE,  EXPIRED,  REVOKED,  };

  @BuiltValueField(wireName: r'requested_at')
  DateTime get requestedAt;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  AuditAccessGrantView._();

  factory AuditAccessGrantView([void updates(AuditAccessGrantViewBuilder b)]) =
      _$AuditAccessGrantView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuditAccessGrantViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditAccessGrantView> get serializer =>
      _$AuditAccessGrantViewSerializer();
}

class _$AuditAccessGrantViewSerializer
    implements PrimitiveSerializer<AuditAccessGrantView> {
  @override
  final Iterable<Type> types = const [
    AuditAccessGrantView,
    _$AuditAccessGrantView,
  ];

  @override
  final String wireName = r'AuditAccessGrantView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditAccessGrantView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AuditAccessGrantViewStatusEnum),
    );
    yield r'requested_at';
    yield serializers.serialize(
      object.requestedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuditAccessGrantView object, {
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
    required AuditAccessGrantViewBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AuditAccessGrantViewStatusEnum,
                    ),
                  )
                  as AuditAccessGrantViewStatusEnum;
          result.status = valueDes;
          break;
        case r'requested_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.requestedAt = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'revoked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuditAccessGrantView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuditAccessGrantViewBuilder();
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

class AuditAccessGrantViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING_APPROVAL')
  static const AuditAccessGrantViewStatusEnum PENDING_APPROVAL =
      _$auditAccessGrantViewStatusEnum_PENDING_APPROVAL;
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const AuditAccessGrantViewStatusEnum ACTIVE =
      _$auditAccessGrantViewStatusEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const AuditAccessGrantViewStatusEnum EXPIRED =
      _$auditAccessGrantViewStatusEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const AuditAccessGrantViewStatusEnum REVOKED =
      _$auditAccessGrantViewStatusEnum_REVOKED;

  static Serializer<AuditAccessGrantViewStatusEnum> get serializer =>
      _$auditAccessGrantViewStatusEnumSerializer;

  const AuditAccessGrantViewStatusEnum._(String name) : super(name);

  static BuiltSet<AuditAccessGrantViewStatusEnum> get values =>
      _$auditAccessGrantViewStatusEnumValues;
  static AuditAccessGrantViewStatusEnum valueOf(String name) =>
      _$auditAccessGrantViewStatusEnumValueOf(name);
}
