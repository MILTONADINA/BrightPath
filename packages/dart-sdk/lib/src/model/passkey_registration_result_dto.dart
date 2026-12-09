//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_registration_result_dto.g.dart';

/// PasskeyRegistrationResultDto
///
/// Properties:
/// * [success]
/// * [credentialId]
/// * [recovered]
@BuiltValue()
abstract class PasskeyRegistrationResultDto
    implements
        Built<
          PasskeyRegistrationResultDto,
          PasskeyRegistrationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'credentialId')
  String get credentialId;

  @BuiltValueField(wireName: r'recovered')
  bool? get recovered;

  PasskeyRegistrationResultDto._();

  factory PasskeyRegistrationResultDto([
    void updates(PasskeyRegistrationResultDtoBuilder b),
  ]) = _$PasskeyRegistrationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyRegistrationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyRegistrationResultDto> get serializer =>
      _$PasskeyRegistrationResultDtoSerializer();
}

class _$PasskeyRegistrationResultDtoSerializer
    implements PrimitiveSerializer<PasskeyRegistrationResultDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyRegistrationResultDto,
    _$PasskeyRegistrationResultDto,
  ];

  @override
  final String wireName = r'PasskeyRegistrationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyRegistrationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'credentialId';
    yield serializers.serialize(
      object.credentialId,
      specifiedType: const FullType(String),
    );
    if (object.recovered != null) {
      yield r'recovered';
      yield serializers.serialize(
        object.recovered,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyRegistrationResultDto object, {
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
    required PasskeyRegistrationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'credentialId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.credentialId = valueDes;
          break;
        case r'recovered':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.recovered = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyRegistrationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyRegistrationResultDtoBuilder();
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
