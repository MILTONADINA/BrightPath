//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/passkey_registration_creation_options_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_registration_options_result_dto.g.dart';

/// PasskeyRegistrationOptionsResultDto
///
/// Properties:
/// * [ceremonyId]
/// * [options]
@BuiltValue()
abstract class PasskeyRegistrationOptionsResultDto
    implements
        Built<
          PasskeyRegistrationOptionsResultDto,
          PasskeyRegistrationOptionsResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'ceremonyId')
  String get ceremonyId;

  @BuiltValueField(wireName: r'options')
  PasskeyRegistrationCreationOptionsDto get options;

  PasskeyRegistrationOptionsResultDto._();

  factory PasskeyRegistrationOptionsResultDto([
    void updates(PasskeyRegistrationOptionsResultDtoBuilder b),
  ]) = _$PasskeyRegistrationOptionsResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyRegistrationOptionsResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyRegistrationOptionsResultDto> get serializer =>
      _$PasskeyRegistrationOptionsResultDtoSerializer();
}

class _$PasskeyRegistrationOptionsResultDtoSerializer
    implements PrimitiveSerializer<PasskeyRegistrationOptionsResultDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyRegistrationOptionsResultDto,
    _$PasskeyRegistrationOptionsResultDto,
  ];

  @override
  final String wireName = r'PasskeyRegistrationOptionsResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyRegistrationOptionsResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ceremonyId';
    yield serializers.serialize(
      object.ceremonyId,
      specifiedType: const FullType(String),
    );
    yield r'options';
    yield serializers.serialize(
      object.options,
      specifiedType: const FullType(PasskeyRegistrationCreationOptionsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyRegistrationOptionsResultDto object, {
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
    required PasskeyRegistrationOptionsResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ceremonyId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyId = valueDes;
          break;
        case r'options':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyRegistrationCreationOptionsDto,
                    ),
                  )
                  as PasskeyRegistrationCreationOptionsDto;
          result.options.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyRegistrationOptionsResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyRegistrationOptionsResultDtoBuilder();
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
