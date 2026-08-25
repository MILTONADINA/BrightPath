//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_rate_limit_config_dto.g.dart';

/// UpdateRateLimitConfigDto
///
/// Properties:
/// * [endpointKey]
/// * [maxRequests] - Max requests per window
/// * [windowSeconds] - Window length in seconds
/// * [scope]
/// * [description]
@BuiltValue()
abstract class UpdateRateLimitConfigDto
    implements
        Built<UpdateRateLimitConfigDto, UpdateRateLimitConfigDtoBuilder> {
  @BuiltValueField(wireName: r'endpoint_key')
  String? get endpointKey;

  /// Max requests per window
  @BuiltValueField(wireName: r'max_requests')
  num? get maxRequests;

  /// Window length in seconds
  @BuiltValueField(wireName: r'window_seconds')
  num? get windowSeconds;

  @BuiltValueField(wireName: r'scope')
  UpdateRateLimitConfigDtoScopeEnum? get scope;
  // enum scopeEnum {  ip,  tenant,  user,  };

  @BuiltValueField(wireName: r'description')
  String? get description;

  UpdateRateLimitConfigDto._();

  factory UpdateRateLimitConfigDto([
    void updates(UpdateRateLimitConfigDtoBuilder b),
  ]) = _$UpdateRateLimitConfigDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateRateLimitConfigDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateRateLimitConfigDto> get serializer =>
      _$UpdateRateLimitConfigDtoSerializer();
}

class _$UpdateRateLimitConfigDtoSerializer
    implements PrimitiveSerializer<UpdateRateLimitConfigDto> {
  @override
  final Iterable<Type> types = const [
    UpdateRateLimitConfigDto,
    _$UpdateRateLimitConfigDto,
  ];

  @override
  final String wireName = r'UpdateRateLimitConfigDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateRateLimitConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.endpointKey != null) {
      yield r'endpoint_key';
      yield serializers.serialize(
        object.endpointKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxRequests != null) {
      yield r'max_requests';
      yield serializers.serialize(
        object.maxRequests,
        specifiedType: const FullType(num),
      );
    }
    if (object.windowSeconds != null) {
      yield r'window_seconds';
      yield serializers.serialize(
        object.windowSeconds,
        specifiedType: const FullType(num),
      );
    }
    if (object.scope != null) {
      yield r'scope';
      yield serializers.serialize(
        object.scope,
        specifiedType: const FullType(UpdateRateLimitConfigDtoScopeEnum),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateRateLimitConfigDto object, {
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
    required UpdateRateLimitConfigDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'endpoint_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endpointKey = valueDes;
          break;
        case r'max_requests':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxRequests = valueDes;
          break;
        case r'window_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.windowSeconds = valueDes;
          break;
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateRateLimitConfigDtoScopeEnum,
                    ),
                  )
                  as UpdateRateLimitConfigDtoScopeEnum;
          result.scope = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateRateLimitConfigDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateRateLimitConfigDtoBuilder();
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

class UpdateRateLimitConfigDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ip')
  static const UpdateRateLimitConfigDtoScopeEnum ip =
      _$updateRateLimitConfigDtoScopeEnum_ip;
  @BuiltValueEnumConst(wireName: r'tenant')
  static const UpdateRateLimitConfigDtoScopeEnum tenant =
      _$updateRateLimitConfigDtoScopeEnum_tenant;
  @BuiltValueEnumConst(wireName: r'user')
  static const UpdateRateLimitConfigDtoScopeEnum user =
      _$updateRateLimitConfigDtoScopeEnum_user;

  static Serializer<UpdateRateLimitConfigDtoScopeEnum> get serializer =>
      _$updateRateLimitConfigDtoScopeEnumSerializer;

  const UpdateRateLimitConfigDtoScopeEnum._(String name) : super(name);

  static BuiltSet<UpdateRateLimitConfigDtoScopeEnum> get values =>
      _$updateRateLimitConfigDtoScopeEnumValues;
  static UpdateRateLimitConfigDtoScopeEnum valueOf(String name) =>
      _$updateRateLimitConfigDtoScopeEnumValueOf(name);
}
