//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'toggle_gateway_dto.g.dart';

/// ToggleGatewayDto
///
/// Properties:
/// * [enabled] - Whether the gateway should be active
@BuiltValue()
abstract class ToggleGatewayDto
    implements Built<ToggleGatewayDto, ToggleGatewayDtoBuilder> {
  /// Whether the gateway should be active
  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  ToggleGatewayDto._();

  factory ToggleGatewayDto([void updates(ToggleGatewayDtoBuilder b)]) =
      _$ToggleGatewayDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ToggleGatewayDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ToggleGatewayDto> get serializer =>
      _$ToggleGatewayDtoSerializer();
}

class _$ToggleGatewayDtoSerializer
    implements PrimitiveSerializer<ToggleGatewayDto> {
  @override
  final Iterable<Type> types = const [ToggleGatewayDto, _$ToggleGatewayDto];

  @override
  final String wireName = r'ToggleGatewayDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ToggleGatewayDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ToggleGatewayDto object, {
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
    required ToggleGatewayDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ToggleGatewayDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ToggleGatewayDtoBuilder();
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
