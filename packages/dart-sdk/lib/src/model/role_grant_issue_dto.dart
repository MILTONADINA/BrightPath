//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'role_grant_issue_dto.g.dart';

/// RoleGrantIssueDto
///
/// Properties:
/// * [intentId] - Client intent; a retry with the same body returns the same grant
/// * [principalId] - The principal receiving the grant (never the caller)
/// * [role] - One OWNER-GRANT-001 role; platform_operator is never issued here
/// * [organizationId] - The ADR-006 leaf school
/// * [tenantId] - Target tenant; honoured only for the platform operator, otherwise it must equal the session tenant
/// * [effectiveFrom] - Start of the grant window; omitted means now; never in the past
/// * [effectiveTo] - End of the grant window (exclusive); omitted means open-ended
@BuiltValue()
abstract class RoleGrantIssueDto
    implements Built<RoleGrantIssueDto, RoleGrantIssueDtoBuilder> {
  /// Client intent; a retry with the same body returns the same grant
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The principal receiving the grant (never the caller)
  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  /// One OWNER-GRANT-001 role; platform_operator is never issued here
  @BuiltValueField(wireName: r'role')
  RoleGrantIssueDtoRoleEnum get role;
  // enum roleEnum {  platform_operator,  school_administrator,  teacher,  finance_preparer,  finance_approver,  };

  /// The ADR-006 leaf school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Target tenant; honoured only for the platform operator, otherwise it must equal the session tenant
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Start of the grant window; omitted means now; never in the past
  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  /// End of the grant window (exclusive); omitted means open-ended
  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  RoleGrantIssueDto._();

  factory RoleGrantIssueDto([void updates(RoleGrantIssueDtoBuilder b)]) =
      _$RoleGrantIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoleGrantIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoleGrantIssueDto> get serializer =>
      _$RoleGrantIssueDtoSerializer();
}

class _$RoleGrantIssueDtoSerializer
    implements PrimitiveSerializer<RoleGrantIssueDto> {
  @override
  final Iterable<Type> types = const [RoleGrantIssueDto, _$RoleGrantIssueDto];

  @override
  final String wireName = r'RoleGrantIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoleGrantIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(RoleGrantIssueDtoRoleEnum),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RoleGrantIssueDto object, {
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
    required RoleGrantIssueDtoBuilder result,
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
                    specifiedType: const FullType(RoleGrantIssueDtoRoleEnum),
                  )
                  as RoleGrantIssueDtoRoleEnum;
          result.role = valueDes;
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoleGrantIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoleGrantIssueDtoBuilder();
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

class RoleGrantIssueDtoRoleEnum extends EnumClass {
  /// One OWNER-GRANT-001 role; platform_operator is never issued here
  @BuiltValueEnumConst(wireName: r'platform_operator')
  static const RoleGrantIssueDtoRoleEnum platformOperator =
      _$roleGrantIssueDtoRoleEnum_platformOperator;

  /// One OWNER-GRANT-001 role; platform_operator is never issued here
  @BuiltValueEnumConst(wireName: r'school_administrator')
  static const RoleGrantIssueDtoRoleEnum schoolAdministrator =
      _$roleGrantIssueDtoRoleEnum_schoolAdministrator;

  /// One OWNER-GRANT-001 role; platform_operator is never issued here
  @BuiltValueEnumConst(wireName: r'teacher')
  static const RoleGrantIssueDtoRoleEnum teacher =
      _$roleGrantIssueDtoRoleEnum_teacher;

  /// One OWNER-GRANT-001 role; platform_operator is never issued here
  @BuiltValueEnumConst(wireName: r'finance_preparer')
  static const RoleGrantIssueDtoRoleEnum financePreparer =
      _$roleGrantIssueDtoRoleEnum_financePreparer;

  /// One OWNER-GRANT-001 role; platform_operator is never issued here
  @BuiltValueEnumConst(wireName: r'finance_approver')
  static const RoleGrantIssueDtoRoleEnum financeApprover =
      _$roleGrantIssueDtoRoleEnum_financeApprover;

  static Serializer<RoleGrantIssueDtoRoleEnum> get serializer =>
      _$roleGrantIssueDtoRoleEnumSerializer;

  const RoleGrantIssueDtoRoleEnum._(String name) : super(name);

  static BuiltSet<RoleGrantIssueDtoRoleEnum> get values =>
      _$roleGrantIssueDtoRoleEnumValues;
  static RoleGrantIssueDtoRoleEnum valueOf(String name) =>
      _$roleGrantIssueDtoRoleEnumValueOf(name);
}
