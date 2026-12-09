//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_disconnect_response_dto.g.dart';

/// ProviderCustodyDisconnectResponseDto
///
/// Properties:
/// * [disconnected]
/// * [decisionsInvalidated]
@BuiltValue()
abstract class ProviderCustodyDisconnectResponseDto
    implements
        Built<
          ProviderCustodyDisconnectResponseDto,
          ProviderCustodyDisconnectResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'disconnected')
  bool get disconnected;

  @BuiltValueField(wireName: r'decisions_invalidated')
  num get decisionsInvalidated;

  ProviderCustodyDisconnectResponseDto._();

  factory ProviderCustodyDisconnectResponseDto([
    void updates(ProviderCustodyDisconnectResponseDtoBuilder b),
  ]) = _$ProviderCustodyDisconnectResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyDisconnectResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyDisconnectResponseDto> get serializer =>
      _$ProviderCustodyDisconnectResponseDtoSerializer();
}

class _$ProviderCustodyDisconnectResponseDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyDisconnectResponseDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyDisconnectResponseDto,
    _$ProviderCustodyDisconnectResponseDto,
  ];

  @override
  final String wireName = r'ProviderCustodyDisconnectResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyDisconnectResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'disconnected';
    yield serializers.serialize(
      object.disconnected,
      specifiedType: const FullType(bool),
    );
    yield r'decisions_invalidated';
    yield serializers.serialize(
      object.decisionsInvalidated,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyDisconnectResponseDto object, {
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
    required ProviderCustodyDisconnectResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'disconnected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.disconnected = valueDes;
          break;
        case r'decisions_invalidated':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.decisionsInvalidated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyDisconnectResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyDisconnectResponseDtoBuilder();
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
