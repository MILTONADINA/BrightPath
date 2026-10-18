//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_recovery_request_dto.g.dart';

/// BffRecoveryRequestDto
///
/// Properties:
/// * [email]
@BuiltValue()
abstract class BffRecoveryRequestDto
    implements Built<BffRecoveryRequestDto, BffRecoveryRequestDtoBuilder> {
  @BuiltValueField(wireName: r'email')
  String get email;

  BffRecoveryRequestDto._();

  factory BffRecoveryRequestDto([
    void updates(BffRecoveryRequestDtoBuilder b),
  ]) = _$BffRecoveryRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffRecoveryRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffRecoveryRequestDto> get serializer =>
      _$BffRecoveryRequestDtoSerializer();
}

class _$BffRecoveryRequestDtoSerializer
    implements PrimitiveSerializer<BffRecoveryRequestDto> {
  @override
  final Iterable<Type> types = const [
    BffRecoveryRequestDto,
    _$BffRecoveryRequestDto,
  ];

  @override
  final String wireName = r'BffRecoveryRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffRecoveryRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffRecoveryRequestDto object, {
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
    required BffRecoveryRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffRecoveryRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffRecoveryRequestDtoBuilder();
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
