//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_phone_otp_dto.g.dart';

/// VerifyPhoneOtpDto
///
/// Properties:
/// * [verificationId] - Verification row id returned by /auth/otp/send. If omitted, the latest unexpired challenge for the caller is used.
/// * [code] - 6-digit numeric code received via SMS
@BuiltValue()
abstract class VerifyPhoneOtpDto
    implements Built<VerifyPhoneOtpDto, VerifyPhoneOtpDtoBuilder> {
  /// Verification row id returned by /auth/otp/send. If omitted, the latest unexpired challenge for the caller is used.
  @BuiltValueField(wireName: r'verificationId')
  String? get verificationId;

  /// 6-digit numeric code received via SMS
  @BuiltValueField(wireName: r'code')
  String get code;

  VerifyPhoneOtpDto._();

  factory VerifyPhoneOtpDto([void updates(VerifyPhoneOtpDtoBuilder b)]) =
      _$VerifyPhoneOtpDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyPhoneOtpDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyPhoneOtpDto> get serializer =>
      _$VerifyPhoneOtpDtoSerializer();
}

class _$VerifyPhoneOtpDtoSerializer
    implements PrimitiveSerializer<VerifyPhoneOtpDto> {
  @override
  final Iterable<Type> types = const [VerifyPhoneOtpDto, _$VerifyPhoneOtpDto];

  @override
  final String wireName = r'VerifyPhoneOtpDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyPhoneOtpDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.verificationId != null) {
      yield r'verificationId';
      yield serializers.serialize(
        object.verificationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyPhoneOtpDto object, {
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
    required VerifyPhoneOtpDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'verificationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.verificationId = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyPhoneOtpDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyPhoneOtpDtoBuilder();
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
