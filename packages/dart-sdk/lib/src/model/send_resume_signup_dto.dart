//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_resume_signup_dto.g.dart';

/// SendResumeSignupDto
///
/// Properties:
/// * [email] - Email of the pending signup intent
@BuiltValue()
abstract class SendResumeSignupDto
    implements Built<SendResumeSignupDto, SendResumeSignupDtoBuilder> {
  /// Email of the pending signup intent
  @BuiltValueField(wireName: r'email')
  String get email;

  SendResumeSignupDto._();

  factory SendResumeSignupDto([void updates(SendResumeSignupDtoBuilder b)]) =
      _$SendResumeSignupDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendResumeSignupDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendResumeSignupDto> get serializer =>
      _$SendResumeSignupDtoSerializer();
}

class _$SendResumeSignupDtoSerializer
    implements PrimitiveSerializer<SendResumeSignupDto> {
  @override
  final Iterable<Type> types = const [
    SendResumeSignupDto,
    _$SendResumeSignupDto,
  ];

  @override
  final String wireName = r'SendResumeSignupDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendResumeSignupDto object, {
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
    SendResumeSignupDto object, {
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
    required SendResumeSignupDtoBuilder result,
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
  SendResumeSignupDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendResumeSignupDtoBuilder();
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
