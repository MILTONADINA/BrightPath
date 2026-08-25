//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'generate_verification_dto.g.dart';

/// GenerateVerificationDto
///
/// Properties:
/// * [userId] - Signup client id (accepted, not persisted)
/// * [email] - Email address to verify
@BuiltValue()
abstract class GenerateVerificationDto
    implements Built<GenerateVerificationDto, GenerateVerificationDtoBuilder> {
  /// Signup client id (accepted, not persisted)
  @BuiltValueField(wireName: r'userId')
  String get userId;

  /// Email address to verify
  @BuiltValueField(wireName: r'email')
  String get email;

  GenerateVerificationDto._();

  factory GenerateVerificationDto([
    void updates(GenerateVerificationDtoBuilder b),
  ]) = _$GenerateVerificationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GenerateVerificationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GenerateVerificationDto> get serializer =>
      _$GenerateVerificationDtoSerializer();
}

class _$GenerateVerificationDtoSerializer
    implements PrimitiveSerializer<GenerateVerificationDto> {
  @override
  final Iterable<Type> types = const [
    GenerateVerificationDto,
    _$GenerateVerificationDto,
  ];

  @override
  final String wireName = r'GenerateVerificationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GenerateVerificationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GenerateVerificationDto object, {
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
    required GenerateVerificationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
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
  GenerateVerificationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GenerateVerificationDtoBuilder();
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
