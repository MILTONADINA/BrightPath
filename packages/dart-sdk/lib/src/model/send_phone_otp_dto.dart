//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_phone_otp_dto.g.dart';

/// SendPhoneOtpDto
///
/// Properties:
/// * [phone] - Phone number to send the OTP to (E.164)
@BuiltValue()
abstract class SendPhoneOtpDto
    implements Built<SendPhoneOtpDto, SendPhoneOtpDtoBuilder> {
  /// Phone number to send the OTP to (E.164)
  @BuiltValueField(wireName: r'phone')
  String get phone;

  SendPhoneOtpDto._();

  factory SendPhoneOtpDto([void updates(SendPhoneOtpDtoBuilder b)]) =
      _$SendPhoneOtpDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendPhoneOtpDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendPhoneOtpDto> get serializer =>
      _$SendPhoneOtpDtoSerializer();
}

class _$SendPhoneOtpDtoSerializer
    implements PrimitiveSerializer<SendPhoneOtpDto> {
  @override
  final Iterable<Type> types = const [SendPhoneOtpDto, _$SendPhoneOtpDto];

  @override
  final String wireName = r'SendPhoneOtpDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendPhoneOtpDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'phone';
    yield serializers.serialize(
      object.phone,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SendPhoneOtpDto object, {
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
    required SendPhoneOtpDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendPhoneOtpDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendPhoneOtpDtoBuilder();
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
