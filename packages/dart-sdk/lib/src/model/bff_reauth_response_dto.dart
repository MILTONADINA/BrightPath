//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_reauth_response_dto.g.dart';

/// BffReauthResponseDto
///
/// Properties:
/// * [reauthenticatedAt]
/// * [validForSeconds] - Seconds the fresh re-authentication satisfies gated operations
@BuiltValue()
abstract class BffReauthResponseDto
    implements Built<BffReauthResponseDto, BffReauthResponseDtoBuilder> {
  @BuiltValueField(wireName: r'reauthenticatedAt')
  DateTime get reauthenticatedAt;

  /// Seconds the fresh re-authentication satisfies gated operations
  @BuiltValueField(wireName: r'validForSeconds')
  num get validForSeconds;

  BffReauthResponseDto._();

  factory BffReauthResponseDto([void updates(BffReauthResponseDtoBuilder b)]) =
      _$BffReauthResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffReauthResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffReauthResponseDto> get serializer =>
      _$BffReauthResponseDtoSerializer();
}

class _$BffReauthResponseDtoSerializer
    implements PrimitiveSerializer<BffReauthResponseDto> {
  @override
  final Iterable<Type> types = const [
    BffReauthResponseDto,
    _$BffReauthResponseDto,
  ];

  @override
  final String wireName = r'BffReauthResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffReauthResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reauthenticatedAt';
    yield serializers.serialize(
      object.reauthenticatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'validForSeconds';
    yield serializers.serialize(
      object.validForSeconds,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffReauthResponseDto object, {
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
    required BffReauthResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reauthenticatedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.reauthenticatedAt = valueDes;
          break;
        case r'validForSeconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.validForSeconds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffReauthResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffReauthResponseDtoBuilder();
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
