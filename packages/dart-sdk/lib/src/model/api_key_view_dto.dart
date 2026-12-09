//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_key_view_dto.g.dart';

/// ApiKeyViewDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [name]
/// * [keyPrefix]
/// * [permissions]
/// * [rateLimit]
/// * [expiresAt]
/// * [lastUsedAt]
/// * [isActive]
/// * [status]
/// * [createdAt]
@BuiltValue()
abstract class ApiKeyViewDto
    implements Built<ApiKeyViewDto, ApiKeyViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'key_prefix')
  String get keyPrefix;

  @BuiltValueField(wireName: r'permissions')
  BuiltList<String> get permissions;

  @BuiltValueField(wireName: r'rate_limit')
  num get rateLimit;

  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  @BuiltValueField(wireName: r'last_used_at')
  String? get lastUsedAt;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'status')
  ApiKeyViewDtoStatusEnum get status;
  // enum statusEnum {  active,  expired,  revoked,  };

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  ApiKeyViewDto._();

  factory ApiKeyViewDto([void updates(ApiKeyViewDtoBuilder b)]) =
      _$ApiKeyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiKeyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiKeyViewDto> get serializer =>
      _$ApiKeyViewDtoSerializer();
}

class _$ApiKeyViewDtoSerializer implements PrimitiveSerializer<ApiKeyViewDto> {
  @override
  final Iterable<Type> types = const [ApiKeyViewDto, _$ApiKeyViewDto];

  @override
  final String wireName = r'ApiKeyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiKeyViewDto object, {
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
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'key_prefix';
    yield serializers.serialize(
      object.keyPrefix,
      specifiedType: const FullType(String),
    );
    yield r'permissions';
    yield serializers.serialize(
      object.permissions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'rate_limit';
    yield serializers.serialize(
      object.rateLimit,
      specifiedType: const FullType(num),
    );
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.lastUsedAt != null) {
      yield r'last_used_at';
      yield serializers.serialize(
        object.lastUsedAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ApiKeyViewDtoStatusEnum),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiKeyViewDto object, {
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
    required ApiKeyViewDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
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
        case r'rate_limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rateLimit = valueDes;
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
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ApiKeyViewDtoStatusEnum),
                  )
                  as ApiKeyViewDtoStatusEnum;
          result.status = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiKeyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiKeyViewDtoBuilder();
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

class ApiKeyViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const ApiKeyViewDtoStatusEnum active =
      _$apiKeyViewDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'expired')
  static const ApiKeyViewDtoStatusEnum expired =
      _$apiKeyViewDtoStatusEnum_expired;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const ApiKeyViewDtoStatusEnum revoked =
      _$apiKeyViewDtoStatusEnum_revoked;

  static Serializer<ApiKeyViewDtoStatusEnum> get serializer =>
      _$apiKeyViewDtoStatusEnumSerializer;

  const ApiKeyViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ApiKeyViewDtoStatusEnum> get values =>
      _$apiKeyViewDtoStatusEnumValues;
  static ApiKeyViewDtoStatusEnum valueOf(String name) =>
      _$apiKeyViewDtoStatusEnumValueOf(name);
}
