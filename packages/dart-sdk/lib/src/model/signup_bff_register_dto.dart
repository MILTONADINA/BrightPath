//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'signup_bff_register_dto.g.dart';

/// SignupBffRegisterDto
///
/// Properties:
/// * [email]
/// * [password]
@BuiltValue()
abstract class SignupBffRegisterDto
    implements Built<SignupBffRegisterDto, SignupBffRegisterDtoBuilder> {
  @BuiltValueField(wireName: r'email')
  String get email;

  @BuiltValueField(wireName: r'password')
  String get password;

  SignupBffRegisterDto._();

  factory SignupBffRegisterDto([void updates(SignupBffRegisterDtoBuilder b)]) =
      _$SignupBffRegisterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SignupBffRegisterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SignupBffRegisterDto> get serializer =>
      _$SignupBffRegisterDtoSerializer();
}

class _$SignupBffRegisterDtoSerializer
    implements PrimitiveSerializer<SignupBffRegisterDto> {
  @override
  final Iterable<Type> types = const [
    SignupBffRegisterDto,
    _$SignupBffRegisterDto
  ];

  @override
  final String wireName = r'SignupBffRegisterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SignupBffRegisterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    yield r'password';
    yield serializers.serialize(
      object.password,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SignupBffRegisterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SignupBffRegisterDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.email = valueDes;
          break;
        case r'password':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.password = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SignupBffRegisterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SignupBffRegisterDtoBuilder();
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
