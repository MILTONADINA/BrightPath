//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grant_principal_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'role_grant_list_item_dto.g.dart';

/// RoleGrantListItemDto
///
/// Properties:
/// * [id]
/// * [principalId]
/// * [principalDisplayName]
/// * [role]
/// * [schoolId]
/// * [operations]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [grantedBy]
/// * [grantedAt]
/// * [state]
/// * [revokedAt]
/// * [revocationReason]
@BuiltValue()
abstract class RoleGrantListItemDto
    implements Built<RoleGrantListItemDto, RoleGrantListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'principal_display_name')
  String? get principalDisplayName;

  @BuiltValueField(wireName: r'role')
  String get role;

  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  @BuiltValueField(wireName: r'operations')
  BuiltList<String> get operations;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'granted_by')
  GrantPrincipalDto get grantedBy;

  @BuiltValueField(wireName: r'granted_at')
  DateTime get grantedAt;

  @BuiltValueField(wireName: r'state')
  RoleGrantListItemDtoStateEnum get state;
  // enum stateEnum {  ACTIVE,  REVOKED,  INACTIVE,  };

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  @BuiltValueField(wireName: r'revocation_reason')
  String? get revocationReason;

  RoleGrantListItemDto._();

  factory RoleGrantListItemDto([void updates(RoleGrantListItemDtoBuilder b)]) =
      _$RoleGrantListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoleGrantListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoleGrantListItemDto> get serializer =>
      _$RoleGrantListItemDtoSerializer();
}

class _$RoleGrantListItemDtoSerializer
    implements PrimitiveSerializer<RoleGrantListItemDto> {
  @override
  final Iterable<Type> types = const [
    RoleGrantListItemDto,
    _$RoleGrantListItemDto,
  ];

  @override
  final String wireName = r'RoleGrantListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoleGrantListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'principal_display_name';
    yield object.principalDisplayName == null
        ? null
        : serializers.serialize(
            object.principalDisplayName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    yield r'granted_by';
    yield serializers.serialize(
      object.grantedBy,
      specifiedType: const FullType(GrantPrincipalDto),
    );
    yield r'granted_at';
    yield serializers.serialize(
      object.grantedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RoleGrantListItemDtoStateEnum),
    );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'revocation_reason';
    yield object.revocationReason == null
        ? null
        : serializers.serialize(
            object.revocationReason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoleGrantListItemDto object, {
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
    required RoleGrantListItemDtoBuilder result,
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
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'principal_display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.principalDisplayName = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operations.replace(valueDes);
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
        case r'granted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(GrantPrincipalDto),
                  )
                  as GrantPrincipalDto;
          result.grantedBy.replace(valueDes);
          break;
        case r'granted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.grantedAt = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RoleGrantListItemDtoStateEnum,
                    ),
                  )
                  as RoleGrantListItemDtoStateEnum;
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
        case r'revocation_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.revocationReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoleGrantListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoleGrantListItemDtoBuilder();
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

class RoleGrantListItemDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const RoleGrantListItemDtoStateEnum ACTIVE =
      _$roleGrantListItemDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const RoleGrantListItemDtoStateEnum REVOKED =
      _$roleGrantListItemDtoStateEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'INACTIVE')
  static const RoleGrantListItemDtoStateEnum INACTIVE =
      _$roleGrantListItemDtoStateEnum_INACTIVE;

  static Serializer<RoleGrantListItemDtoStateEnum> get serializer =>
      _$roleGrantListItemDtoStateEnumSerializer;

  const RoleGrantListItemDtoStateEnum._(String name) : super(name);

  static BuiltSet<RoleGrantListItemDtoStateEnum> get values =>
      _$roleGrantListItemDtoStateEnumValues;
  static RoleGrantListItemDtoStateEnum valueOf(String name) =>
      _$roleGrantListItemDtoStateEnumValueOf(name);
}
