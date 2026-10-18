//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_accepted_response_dto.g.dart';

/// BffAcceptedResponseDto
///
/// Properties:
/// * [accepted] - Always true: the request was accepted, whether or not an account exists
@BuiltValue()
abstract class BffAcceptedResponseDto
    implements Built<BffAcceptedResponseDto, BffAcceptedResponseDtoBuilder> {
  /// Always true: the request was accepted, whether or not an account exists
  @BuiltValueField(wireName: r'accepted')
  bool get accepted;

  BffAcceptedResponseDto._();

  factory BffAcceptedResponseDto([
    void updates(BffAcceptedResponseDtoBuilder b),
  ]) = _$BffAcceptedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffAcceptedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffAcceptedResponseDto> get serializer =>
      _$BffAcceptedResponseDtoSerializer();
}

class _$BffAcceptedResponseDtoSerializer
    implements PrimitiveSerializer<BffAcceptedResponseDto> {
  @override
  final Iterable<Type> types = const [
    BffAcceptedResponseDto,
    _$BffAcceptedResponseDto,
  ];

  @override
  final String wireName = r'BffAcceptedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffAcceptedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'accepted';
    yield serializers.serialize(
      object.accepted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffAcceptedResponseDto object, {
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
    required BffAcceptedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'accepted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accepted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffAcceptedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffAcceptedResponseDtoBuilder();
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
