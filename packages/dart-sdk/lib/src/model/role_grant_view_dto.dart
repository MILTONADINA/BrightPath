//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'role_grant_view_dto.g.dart';

/// RoleGrantViewDto
///
/// Properties:
/// * [id]
/// * [tenantId] - Null only for a PLATFORM (platform operator) grant
/// * [organizationId] - Null only for a PLATFORM (platform operator) grant
/// * [principalId]
/// * [role]
/// * [grantedBy]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [state]
/// * [revokedAt]
/// * [replayed] - True when this answers a retried intent
@BuiltValue()
abstract class RoleGrantViewDto
    implements Built<RoleGrantViewDto, RoleGrantViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Null only for a PLATFORM (platform operator) grant
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Null only for a PLATFORM (platform operator) grant
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'role')
  RoleGrantViewDtoRoleEnum get role;
  // enum roleEnum {  platform_operator,  school_administrator,  teacher,  finance_preparer,  finance_approver,  };

  @BuiltValueField(wireName: r'granted_by')
  String get grantedBy;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'state')
  RoleGrantViewDtoStateEnum get state;
  // enum stateEnum {  ACTIVE,  REVOKED,  };

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  /// True when this answers a retried intent
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  RoleGrantViewDto._();

  factory RoleGrantViewDto([void updates(RoleGrantViewDtoBuilder b)]) =
      _$RoleGrantViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoleGrantViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoleGrantViewDto> get serializer =>
      _$RoleGrantViewDtoSerializer();
}

class _$RoleGrantViewDtoSerializer
    implements PrimitiveSerializer<RoleGrantViewDto> {
  @override
  final Iterable<Type> types = const [RoleGrantViewDto, _$RoleGrantViewDto];

  @override
  final String wireName = r'RoleGrantViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoleGrantViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(RoleGrantViewDtoRoleEnum),
    );
    yield r'granted_by';
    yield serializers.serialize(
      object.grantedBy,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RoleGrantViewDtoStateEnum),
    );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoleGrantViewDto object, {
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
    required RoleGrantViewDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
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
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RoleGrantViewDtoRoleEnum),
                  )
                  as RoleGrantViewDtoRoleEnum;
          result.role = valueDes;
          break;
        case r'granted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantedBy = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RoleGrantViewDtoStateEnum),
                  )
                  as RoleGrantViewDtoStateEnum;
          result.state = valueDes;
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
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoleGrantViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoleGrantViewDtoBuilder();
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

class RoleGrantViewDtoRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'platform_operator')
  static const RoleGrantViewDtoRoleEnum platformOperator =
      _$roleGrantViewDtoRoleEnum_platformOperator;
  @BuiltValueEnumConst(wireName: r'school_administrator')
  static const RoleGrantViewDtoRoleEnum schoolAdministrator =
      _$roleGrantViewDtoRoleEnum_schoolAdministrator;
  @BuiltValueEnumConst(wireName: r'teacher')
  static const RoleGrantViewDtoRoleEnum teacher =
      _$roleGrantViewDtoRoleEnum_teacher;
  @BuiltValueEnumConst(wireName: r'finance_preparer')
  static const RoleGrantViewDtoRoleEnum financePreparer =
      _$roleGrantViewDtoRoleEnum_financePreparer;
  @BuiltValueEnumConst(wireName: r'finance_approver')
  static const RoleGrantViewDtoRoleEnum financeApprover =
      _$roleGrantViewDtoRoleEnum_financeApprover;

  static Serializer<RoleGrantViewDtoRoleEnum> get serializer =>
      _$roleGrantViewDtoRoleEnumSerializer;

  const RoleGrantViewDtoRoleEnum._(String name) : super(name);

  static BuiltSet<RoleGrantViewDtoRoleEnum> get values =>
      _$roleGrantViewDtoRoleEnumValues;
  static RoleGrantViewDtoRoleEnum valueOf(String name) =>
      _$roleGrantViewDtoRoleEnumValueOf(name);
}

class RoleGrantViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const RoleGrantViewDtoStateEnum ACTIVE =
      _$roleGrantViewDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const RoleGrantViewDtoStateEnum REVOKED =
      _$roleGrantViewDtoStateEnum_REVOKED;

  static Serializer<RoleGrantViewDtoStateEnum> get serializer =>
      _$roleGrantViewDtoStateEnumSerializer;

  const RoleGrantViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<RoleGrantViewDtoStateEnum> get values =>
      _$roleGrantViewDtoStateEnumValues;
  static RoleGrantViewDtoStateEnum valueOf(String name) =>
      _$roleGrantViewDtoStateEnumValueOf(name);
}
