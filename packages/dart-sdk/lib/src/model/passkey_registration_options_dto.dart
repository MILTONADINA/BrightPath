//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_registration_options_dto.g.dart';

/// PasskeyRegistrationOptionsDto
///
/// Properties:
/// * [name] - User-visible label for this passkey
@BuiltValue()
abstract class PasskeyRegistrationOptionsDto
    implements
        Built<
          PasskeyRegistrationOptionsDto,
          PasskeyRegistrationOptionsDtoBuilder
        > {
  /// User-visible label for this passkey
  @BuiltValueField(wireName: r'name')
  String? get name;

  PasskeyRegistrationOptionsDto._();

  factory PasskeyRegistrationOptionsDto([
    void updates(PasskeyRegistrationOptionsDtoBuilder b),
  ]) = _$PasskeyRegistrationOptionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyRegistrationOptionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyRegistrationOptionsDto> get serializer =>
      _$PasskeyRegistrationOptionsDtoSerializer();
}

class _$PasskeyRegistrationOptionsDtoSerializer
    implements PrimitiveSerializer<PasskeyRegistrationOptionsDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyRegistrationOptionsDto,
    _$PasskeyRegistrationOptionsDto,
  ];

  @override
  final String wireName = r'PasskeyRegistrationOptionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyRegistrationOptionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyRegistrationOptionsDto object, {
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
    required PasskeyRegistrationOptionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyRegistrationOptionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyRegistrationOptionsDtoBuilder();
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
