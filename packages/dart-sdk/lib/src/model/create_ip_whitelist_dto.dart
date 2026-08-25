//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_ip_whitelist_dto.g.dart';

/// CreateIpWhitelistDto
///
/// Properties:
/// * [ipAddress] - IP address or CIDR to allowlist
/// * [description] - Description
/// * [isActive]
/// * [expiresAt] - Expiry timestamp
@BuiltValue()
abstract class CreateIpWhitelistDto
    implements Built<CreateIpWhitelistDto, CreateIpWhitelistDtoBuilder> {
  /// IP address or CIDR to allowlist
  @BuiltValueField(wireName: r'ip_address')
  String get ipAddress;

  /// Description
  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Expiry timestamp
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  CreateIpWhitelistDto._();

  factory CreateIpWhitelistDto([void updates(CreateIpWhitelistDtoBuilder b)]) =
      _$CreateIpWhitelistDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateIpWhitelistDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateIpWhitelistDto> get serializer =>
      _$CreateIpWhitelistDtoSerializer();
}

class _$CreateIpWhitelistDtoSerializer
    implements PrimitiveSerializer<CreateIpWhitelistDto> {
  @override
  final Iterable<Type> types = const [
    CreateIpWhitelistDto,
    _$CreateIpWhitelistDto,
  ];

  @override
  final String wireName = r'CreateIpWhitelistDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateIpWhitelistDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ip_address';
    yield serializers.serialize(
      object.ipAddress,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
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
    CreateIpWhitelistDto object, {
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
    required CreateIpWhitelistDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ip_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ipAddress = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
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
  CreateIpWhitelistDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateIpWhitelistDtoBuilder();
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
