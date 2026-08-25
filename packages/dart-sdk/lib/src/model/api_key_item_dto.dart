//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_key_item_dto.g.dart';

/// ApiKeyItemDto
///
/// Properties:
/// * [id] - Persisted API key id
/// * [name] - Name of the API key
/// * [key] - The API key secret value (create only)
/// * [keyPrefix] - Non-secret prefix of the persisted key
/// * [permissions] - Permission scopes granted to the key
/// * [lastUsedAt] - Last time the key was used (ISO 8601)
/// * [createdAt] - Creation timestamp (ISO 8601)
/// * [expiresAt] - Expiry timestamp (ISO 8601)
/// * [isActive] - Whether the key is active
/// * [enabled] - Whether the API key is enabled
/// * [usageCount] - Number of times the key has been used
/// * [authenticatesRequests] - Server-computed and read-only: whether this key can authenticate a request. Accepted so the GET response can be sent back unchanged; the submitted value is ignored.
@BuiltValue()
abstract class ApiKeyItemDto
    implements Built<ApiKeyItemDto, ApiKeyItemDtoBuilder> {
  /// Persisted API key id
  @BuiltValueField(wireName: r'id')
  String? get id;

  /// Name of the API key
  @BuiltValueField(wireName: r'name')
  String get name;

  /// The API key secret value (create only)
  @BuiltValueField(wireName: r'key')
  String? get key;

  /// Non-secret prefix of the persisted key
  @BuiltValueField(wireName: r'key_prefix')
  String? get keyPrefix;

  /// Permission scopes granted to the key
  @BuiltValueField(wireName: r'permissions')
  BuiltList<String>? get permissions;

  /// Last time the key was used (ISO 8601)
  @BuiltValueField(wireName: r'last_used_at')
  String? get lastUsedAt;

  /// Creation timestamp (ISO 8601)
  @BuiltValueField(wireName: r'created_at')
  String? get createdAt;

  /// Expiry timestamp (ISO 8601)
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  /// Whether the key is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Whether the API key is enabled
  @BuiltValueField(wireName: r'enabled')
  bool? get enabled;

  /// Number of times the key has been used
  @BuiltValueField(wireName: r'usage_count')
  num? get usageCount;

  /// Server-computed and read-only: whether this key can authenticate a request. Accepted so the GET response can be sent back unchanged; the submitted value is ignored.
  @BuiltValueField(wireName: r'authenticates_requests')
  bool? get authenticatesRequests;

  ApiKeyItemDto._();

  factory ApiKeyItemDto([void updates(ApiKeyItemDtoBuilder b)]) =
      _$ApiKeyItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiKeyItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiKeyItemDto> get serializer =>
      _$ApiKeyItemDtoSerializer();
}

class _$ApiKeyItemDtoSerializer implements PrimitiveSerializer<ApiKeyItemDto> {
  @override
  final Iterable<Type> types = const [ApiKeyItemDto, _$ApiKeyItemDto];

  @override
  final String wireName = r'ApiKeyItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiKeyItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.key != null) {
      yield r'key';
      yield serializers.serialize(
        object.key,
        specifiedType: const FullType(String),
      );
    }
    if (object.keyPrefix != null) {
      yield r'key_prefix';
      yield serializers.serialize(
        object.keyPrefix,
        specifiedType: const FullType(String),
      );
    }
    if (object.permissions != null) {
      yield r'permissions';
      yield serializers.serialize(
        object.permissions,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.lastUsedAt != null) {
      yield r'last_used_at';
      yield serializers.serialize(
        object.lastUsedAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.createdAt != null) {
      yield r'created_at';
      yield serializers.serialize(
        object.createdAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.enabled != null) {
      yield r'enabled';
      yield serializers.serialize(
        object.enabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.usageCount != null) {
      yield r'usage_count';
      yield serializers.serialize(
        object.usageCount,
        specifiedType: const FullType(num),
      );
    }
    if (object.authenticatesRequests != null) {
      yield r'authenticates_requests';
      yield serializers.serialize(
        object.authenticatesRequests,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiKeyItemDto object, {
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
    required ApiKeyItemDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.key = valueDes;
          break;
        case r'key_prefix':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.keyPrefix = valueDes;
          break;
        case r'permissions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.permissions.replace(valueDes);
          break;
        case r'last_used_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lastUsedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'usage_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.usageCount = valueDes;
          break;
        case r'authenticates_requests':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.authenticatesRequests = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiKeyItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiKeyItemDtoBuilder();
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
