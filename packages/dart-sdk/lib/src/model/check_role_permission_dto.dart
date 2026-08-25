//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_role_permission_dto.g.dart';

/// CheckRolePermissionDto
///
/// Properties:
/// * [userId] - User ID to check
/// * [action] - Action to check permission for
/// * [entityType] - Entity type for the permission check
/// * [entityId] - Specific entity ID
@BuiltValue()
abstract class CheckRolePermissionDto
    implements Built<CheckRolePermissionDto, CheckRolePermissionDtoBuilder> {
  /// User ID to check
  @BuiltValueField(wireName: r'userId')
  String get userId;

  /// Action to check permission for
  @BuiltValueField(wireName: r'action')
  String get action;

  /// Entity type for the permission check
  @BuiltValueField(wireName: r'entityType')
  String get entityType;

  /// Specific entity ID
  @BuiltValueField(wireName: r'entityId')
  String? get entityId;

  CheckRolePermissionDto._();

  factory CheckRolePermissionDto([
    void updates(CheckRolePermissionDtoBuilder b),
  ]) = _$CheckRolePermissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckRolePermissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckRolePermissionDto> get serializer =>
      _$CheckRolePermissionDtoSerializer();
}

class _$CheckRolePermissionDtoSerializer
    implements PrimitiveSerializer<CheckRolePermissionDto> {
  @override
  final Iterable<Type> types = const [
    CheckRolePermissionDto,
    _$CheckRolePermissionDto,
  ];

  @override
  final String wireName = r'CheckRolePermissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckRolePermissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'entityType';
    yield serializers.serialize(
      object.entityType,
      specifiedType: const FullType(String),
    );
    if (object.entityId != null) {
      yield r'entityId';
      yield serializers.serialize(
        object.entityId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckRolePermissionDto object, {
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
    required CheckRolePermissionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'entityType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityType = valueDes;
          break;
        case r'entityId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckRolePermissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckRolePermissionDtoBuilder();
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
