//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'session_list_item_dto.g.dart';

/// SessionListItemDto
///
/// Properties:
/// * [id]
/// * [userId]
/// * [tenantId]
/// * [ipAddress]
/// * [userAgent]
/// * [deviceInfo]
/// * [startedAt]
/// * [lastActiveAt]
/// * [expiresAt]
/// * [endedAt]
/// * [isActive]
@BuiltValue()
abstract class SessionListItemDto
    implements Built<SessionListItemDto, SessionListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'user_id')
  String get userId;

  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  @BuiltValueField(wireName: r'ip_address')
  String? get ipAddress;

  @BuiltValueField(wireName: r'user_agent')
  String? get userAgent;

  @BuiltValueField(wireName: r'device_info')
  BuiltMap<String, JsonObject?>? get deviceInfo;

  @BuiltValueField(wireName: r'started_at')
  DateTime? get startedAt;

  @BuiltValueField(wireName: r'last_active_at')
  DateTime? get lastActiveAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'ended_at')
  DateTime? get endedAt;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  SessionListItemDto._();

  factory SessionListItemDto([void updates(SessionListItemDtoBuilder b)]) =
      _$SessionListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SessionListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SessionListItemDto> get serializer =>
      _$SessionListItemDtoSerializer();
}

class _$SessionListItemDtoSerializer
    implements PrimitiveSerializer<SessionListItemDto> {
  @override
  final Iterable<Type> types = const [SessionListItemDto, _$SessionListItemDto];

  @override
  final String wireName = r'SessionListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SessionListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'ip_address';
    yield object.ipAddress == null
        ? null
        : serializers.serialize(
            object.ipAddress,
            specifiedType: const FullType.nullable(String),
          );
    yield r'user_agent';
    yield object.userAgent == null
        ? null
        : serializers.serialize(
            object.userAgent,
            specifiedType: const FullType.nullable(String),
          );
    yield r'device_info';
    yield object.deviceInfo == null
        ? null
        : serializers.serialize(
            object.deviceInfo,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
    yield r'started_at';
    yield object.startedAt == null
        ? null
        : serializers.serialize(
            object.startedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'last_active_at';
    yield object.lastActiveAt == null
        ? null
        : serializers.serialize(
            object.lastActiveAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'ended_at';
    yield object.endedAt == null
        ? null
        : serializers.serialize(
            object.endedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'is_active';
    yield object.isActive == null
        ? null
        : serializers.serialize(
            object.isActive,
            specifiedType: const FullType.nullable(bool),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SessionListItemDto object, {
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
    required SessionListItemDtoBuilder result,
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
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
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
        case r'ip_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ipAddress = valueDes;
          break;
        case r'user_agent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.userAgent = valueDes;
          break;
        case r'device_info':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.deviceInfo.replace(valueDes);
          break;
        case r'started_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startedAt = valueDes;
          break;
        case r'last_active_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastActiveAt = valueDes;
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
        case r'ended_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endedAt = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SessionListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SessionListItemDtoBuilder();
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
