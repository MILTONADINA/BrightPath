//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'current_user_roles_response_dto.g.dart';

/// CurrentUserRolesResponseDto
///
/// Properties:
/// * [roles] - Effective role names
/// * [authorityVersion] - Opaque version of role, profile-scope, and student/family authority
/// * [grantSchools] - ADR-006 / BP-ACCOUNT-MULTITENANT-001: distinct leaf school organization ids at which this user holds a current (active, unrevoked, unexpired) school role grant in the session tenant; never a group root. May be empty; empty for an impersonated request.
@BuiltValue()
abstract class CurrentUserRolesResponseDto
    implements
        Built<CurrentUserRolesResponseDto, CurrentUserRolesResponseDtoBuilder> {
  /// Effective role names
  @BuiltValueField(wireName: r'roles')
  BuiltList<String> get roles;

  /// Opaque version of role, profile-scope, and student/family authority
  @BuiltValueField(wireName: r'authorityVersion')
  String get authorityVersion;

  /// ADR-006 / BP-ACCOUNT-MULTITENANT-001: distinct leaf school organization ids at which this user holds a current (active, unrevoked, unexpired) school role grant in the session tenant; never a group root. May be empty; empty for an impersonated request.
  @BuiltValueField(wireName: r'grant_schools')
  BuiltList<String> get grantSchools;

  CurrentUserRolesResponseDto._();

  factory CurrentUserRolesResponseDto([
    void updates(CurrentUserRolesResponseDtoBuilder b),
  ]) = _$CurrentUserRolesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CurrentUserRolesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CurrentUserRolesResponseDto> get serializer =>
      _$CurrentUserRolesResponseDtoSerializer();
}

class _$CurrentUserRolesResponseDtoSerializer
    implements PrimitiveSerializer<CurrentUserRolesResponseDto> {
  @override
  final Iterable<Type> types = const [
    CurrentUserRolesResponseDto,
    _$CurrentUserRolesResponseDto,
  ];

  @override
  final String wireName = r'CurrentUserRolesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CurrentUserRolesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'roles';
    yield serializers.serialize(
      object.roles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'authorityVersion';
    yield serializers.serialize(
      object.authorityVersion,
      specifiedType: const FullType(String),
    );
    yield r'grant_schools';
    yield serializers.serialize(
      object.grantSchools,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CurrentUserRolesResponseDto object, {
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
    required CurrentUserRolesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'roles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.roles.replace(valueDes);
          break;
        case r'authorityVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityVersion = valueDes;
          break;
        case r'grant_schools':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.grantSchools.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CurrentUserRolesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CurrentUserRolesResponseDtoBuilder();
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
