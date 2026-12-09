//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'onboarding_send_otp_dto.g.dart';

/// OnboardingSendOtpDto
///
/// Properties:
/// * [identifier] - Phone number or email to send OTP to
@BuiltValue()
abstract class OnboardingSendOtpDto
    implements Built<OnboardingSendOtpDto, OnboardingSendOtpDtoBuilder> {
  /// Phone number or email to send OTP to
  @BuiltValueField(wireName: r'identifier')
  String get identifier;

  OnboardingSendOtpDto._();

  factory OnboardingSendOtpDto([void updates(OnboardingSendOtpDtoBuilder b)]) =
      _$OnboardingSendOtpDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OnboardingSendOtpDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OnboardingSendOtpDto> get serializer =>
      _$OnboardingSendOtpDtoSerializer();
}

class _$OnboardingSendOtpDtoSerializer
    implements PrimitiveSerializer<OnboardingSendOtpDto> {
  @override
  final Iterable<Type> types = const [
    OnboardingSendOtpDto,
    _$OnboardingSendOtpDto,
  ];

  @override
  final String wireName = r'OnboardingSendOtpDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OnboardingSendOtpDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'identifier';
    yield serializers.serialize(
      object.identifier,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OnboardingSendOtpDto object, {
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
    required OnboardingSendOtpDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'identifier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.identifier = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OnboardingSendOtpDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OnboardingSendOtpDtoBuilder();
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
