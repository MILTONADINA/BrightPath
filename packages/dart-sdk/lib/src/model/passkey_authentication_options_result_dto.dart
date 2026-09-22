//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/passkey_authentication_request_options_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_authentication_options_result_dto.g.dart';

/// PasskeyAuthenticationOptionsResultDto
///
/// Properties:
/// * [ceremonyId]
/// * [options]
@BuiltValue()
abstract class PasskeyAuthenticationOptionsResultDto
    implements
        Built<
          PasskeyAuthenticationOptionsResultDto,
          PasskeyAuthenticationOptionsResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'ceremonyId')
  String get ceremonyId;

  @BuiltValueField(wireName: r'options')
  PasskeyAuthenticationRequestOptionsDto get options;

  PasskeyAuthenticationOptionsResultDto._();

  factory PasskeyAuthenticationOptionsResultDto([
    void updates(PasskeyAuthenticationOptionsResultDtoBuilder b),
  ]) = _$PasskeyAuthenticationOptionsResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyAuthenticationOptionsResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyAuthenticationOptionsResultDto> get serializer =>
      _$PasskeyAuthenticationOptionsResultDtoSerializer();
}

class _$PasskeyAuthenticationOptionsResultDtoSerializer
    implements PrimitiveSerializer<PasskeyAuthenticationOptionsResultDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyAuthenticationOptionsResultDto,
    _$PasskeyAuthenticationOptionsResultDto,
  ];

  @override
  final String wireName = r'PasskeyAuthenticationOptionsResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyAuthenticationOptionsResultDto object, {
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
      specifiedType: const FullType(PasskeyAuthenticationRequestOptionsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyAuthenticationOptionsResultDto object, {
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
    required PasskeyAuthenticationOptionsResultDtoBuilder result,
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
                      PasskeyAuthenticationRequestOptionsDto,
                    ),
                  )
                  as PasskeyAuthenticationRequestOptionsDto;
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
  PasskeyAuthenticationOptionsResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyAuthenticationOptionsResultDtoBuilder();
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
