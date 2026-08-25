//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_api_key_dto.g.dart';

/// CreateApiKeyDto
///
/// Properties:
/// * [name] - Human-readable name for the key
/// * [permissions] - Permission scopes
/// * [rateLimit] - Requests-per-hour rate limit
/// * [expiresAt] - ISO expiry timestamp
@BuiltValue()
abstract class CreateApiKeyDto
    implements Built<CreateApiKeyDto, CreateApiKeyDtoBuilder> {
  /// Human-readable name for the key
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Permission scopes
  @BuiltValueField(wireName: r'permissions')
  BuiltList<String> get permissions;

  /// Requests-per-hour rate limit
  @BuiltValueField(wireName: r'rate_limit')
  num? get rateLimit;

  /// ISO expiry timestamp
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  CreateApiKeyDto._();

  factory CreateApiKeyDto([void updates(CreateApiKeyDtoBuilder b)]) =
      _$CreateApiKeyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateApiKeyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateApiKeyDto> get serializer =>
      _$CreateApiKeyDtoSerializer();
}

class _$CreateApiKeyDtoSerializer
    implements PrimitiveSerializer<CreateApiKeyDto> {
  @override
  final Iterable<Type> types = const [CreateApiKeyDto, _$CreateApiKeyDto];

  @override
  final String wireName = r'CreateApiKeyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateApiKeyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'permissions';
    yield serializers.serialize(
      object.permissions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.rateLimit != null) {
      yield r'rate_limit';
      yield serializers.serialize(
        object.rateLimit,
        specifiedType: const FullType(num),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateApiKeyDto object, {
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
    required CreateApiKeyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateApiKeyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateApiKeyDtoBuilder();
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
