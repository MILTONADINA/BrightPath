//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'delegation_permission_scope_dto.g.dart';

/// DelegationPermissionScopeDto
///
/// Properties:
/// * [permission]
@BuiltValue()
abstract class DelegationPermissionScopeDto
    implements
        Built<
          DelegationPermissionScopeDto,
          DelegationPermissionScopeDtoBuilder
        > {
  @BuiltValueField(wireName: r'permission')
  DelegationPermissionScopeDtoPermissionEnum get permission;
  // enum permissionEnum {  verify_grades,  };

  DelegationPermissionScopeDto._();

  factory DelegationPermissionScopeDto([
    void updates(DelegationPermissionScopeDtoBuilder b),
  ]) = _$DelegationPermissionScopeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DelegationPermissionScopeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DelegationPermissionScopeDto> get serializer =>
      _$DelegationPermissionScopeDtoSerializer();
}

class _$DelegationPermissionScopeDtoSerializer
    implements PrimitiveSerializer<DelegationPermissionScopeDto> {
  @override
  final Iterable<Type> types = const [
    DelegationPermissionScopeDto,
    _$DelegationPermissionScopeDto,
  ];

  @override
  final String wireName = r'DelegationPermissionScopeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DelegationPermissionScopeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'permission';
    yield serializers.serialize(
      object.permission,
      specifiedType: const FullType(DelegationPermissionScopeDtoPermissionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DelegationPermissionScopeDto object, {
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
    required DelegationPermissionScopeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'permission':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DelegationPermissionScopeDtoPermissionEnum,
                    ),
                  )
                  as DelegationPermissionScopeDtoPermissionEnum;
          result.permission = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DelegationPermissionScopeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DelegationPermissionScopeDtoBuilder();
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

class DelegationPermissionScopeDtoPermissionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'verify_grades')
  static const DelegationPermissionScopeDtoPermissionEnum verifyGrades =
      _$delegationPermissionScopeDtoPermissionEnum_verifyGrades;

  static Serializer<DelegationPermissionScopeDtoPermissionEnum>
  get serializer => _$delegationPermissionScopeDtoPermissionEnumSerializer;

  const DelegationPermissionScopeDtoPermissionEnum._(String name) : super(name);

  static BuiltSet<DelegationPermissionScopeDtoPermissionEnum> get values =>
      _$delegationPermissionScopeDtoPermissionEnumValues;
  static DelegationPermissionScopeDtoPermissionEnum valueOf(String name) =>
      _$delegationPermissionScopeDtoPermissionEnumValueOf(name);
}
