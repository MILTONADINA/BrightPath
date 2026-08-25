//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_role_permission_dto.g.dart';

/// UpsertRolePermissionDto
///
/// Properties:
/// * [role]
/// * [channel]
/// * [canSend]
/// * [canBroadcast]
/// * [requiresApproval]
/// * [dailyLimit]
@BuiltValue()
abstract class UpsertRolePermissionDto
    implements Built<UpsertRolePermissionDto, UpsertRolePermissionDtoBuilder> {
  @BuiltValueField(wireName: r'role')
  String get role;

  @BuiltValueField(wireName: r'channel')
  String? get channel;

  @BuiltValueField(wireName: r'can_send')
  bool? get canSend;

  @BuiltValueField(wireName: r'can_broadcast')
  bool? get canBroadcast;

  @BuiltValueField(wireName: r'requires_approval')
  bool? get requiresApproval;

  @BuiltValueField(wireName: r'daily_limit')
  num? get dailyLimit;

  UpsertRolePermissionDto._();

  factory UpsertRolePermissionDto([
    void updates(UpsertRolePermissionDtoBuilder b),
  ]) = _$UpsertRolePermissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertRolePermissionDtoBuilder b) =>
      b..channel = 'email';

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertRolePermissionDto> get serializer =>
      _$UpsertRolePermissionDtoSerializer();
}

class _$UpsertRolePermissionDtoSerializer
    implements PrimitiveSerializer<UpsertRolePermissionDto> {
  @override
  final Iterable<Type> types = const [
    UpsertRolePermissionDto,
    _$UpsertRolePermissionDto,
  ];

  @override
  final String wireName = r'UpsertRolePermissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertRolePermissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(String),
    );
    if (object.channel != null) {
      yield r'channel';
      yield serializers.serialize(
        object.channel,
        specifiedType: const FullType(String),
      );
    }
    if (object.canSend != null) {
      yield r'can_send';
      yield serializers.serialize(
        object.canSend,
        specifiedType: const FullType(bool),
      );
    }
    if (object.canBroadcast != null) {
      yield r'can_broadcast';
      yield serializers.serialize(
        object.canBroadcast,
        specifiedType: const FullType(bool),
      );
    }
    if (object.requiresApproval != null) {
      yield r'requires_approval';
      yield serializers.serialize(
        object.requiresApproval,
        specifiedType: const FullType(bool),
      );
    }
    if (object.dailyLimit != null) {
      yield r'daily_limit';
      yield serializers.serialize(
        object.dailyLimit,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertRolePermissionDto object, {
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
    required UpsertRolePermissionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'can_send':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canSend = valueDes;
          break;
        case r'can_broadcast':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canBroadcast = valueDes;
          break;
        case r'requires_approval':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requiresApproval = valueDes;
          break;
        case r'daily_limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.dailyLimit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertRolePermissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertRolePermissionDtoBuilder();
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
