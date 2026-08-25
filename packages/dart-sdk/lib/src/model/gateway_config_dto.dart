//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'gateway_config_dto.g.dart';

/// GatewayConfigDto
///
/// Properties:
/// * [config] - Provider-specific credential/config fields (encrypted at rest)
/// * [isEnabled] - Whether the gateway should be active
/// * [isSandbox] - Use the gateway sandbox/test environment
@BuiltValue()
abstract class GatewayConfigDto
    implements Built<GatewayConfigDto, GatewayConfigDtoBuilder> {
  /// Provider-specific credential/config fields (encrypted at rest)
  @BuiltValueField(wireName: r'config')
  BuiltMap<String, JsonObject?>? get config;

  /// Whether the gateway should be active
  @BuiltValueField(wireName: r'is_enabled')
  bool get isEnabled;

  /// Use the gateway sandbox/test environment
  @BuiltValueField(wireName: r'is_sandbox')
  bool? get isSandbox;

  GatewayConfigDto._();

  factory GatewayConfigDto([void updates(GatewayConfigDtoBuilder b)]) =
      _$GatewayConfigDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GatewayConfigDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GatewayConfigDto> get serializer =>
      _$GatewayConfigDtoSerializer();
}

class _$GatewayConfigDtoSerializer
    implements PrimitiveSerializer<GatewayConfigDto> {
  @override
  final Iterable<Type> types = const [GatewayConfigDto, _$GatewayConfigDto];

  @override
  final String wireName = r'GatewayConfigDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GatewayConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.config != null) {
      yield r'config';
      yield serializers.serialize(
        object.config,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    yield r'is_enabled';
    yield serializers.serialize(
      object.isEnabled,
      specifiedType: const FullType(bool),
    );
    if (object.isSandbox != null) {
      yield r'is_sandbox';
      yield serializers.serialize(
        object.isSandbox,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GatewayConfigDto object, {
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
    required GatewayConfigDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'config':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.config.replace(valueDes);
          break;
        case r'is_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEnabled = valueDes;
          break;
        case r'is_sandbox':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isSandbox = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GatewayConfigDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GatewayConfigDtoBuilder();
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
