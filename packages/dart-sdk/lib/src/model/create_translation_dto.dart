//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_translation_dto.g.dart';

/// CreateTranslationDto
///
/// Properties:
/// * [key] - Translation key
/// * [language] - BCP-47 language code (e.g. en, sw, fr)
/// * [value] - Translated value
@BuiltValue()
abstract class CreateTranslationDto
    implements Built<CreateTranslationDto, CreateTranslationDtoBuilder> {
  /// Translation key
  @BuiltValueField(wireName: r'key')
  String get key;

  /// BCP-47 language code (e.g. en, sw, fr)
  @BuiltValueField(wireName: r'language')
  String get language;

  /// Translated value
  @BuiltValueField(wireName: r'value')
  String get value;

  CreateTranslationDto._();

  factory CreateTranslationDto([void updates(CreateTranslationDtoBuilder b)]) =
      _$CreateTranslationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTranslationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTranslationDto> get serializer =>
      _$CreateTranslationDtoSerializer();
}

class _$CreateTranslationDtoSerializer
    implements PrimitiveSerializer<CreateTranslationDto> {
  @override
  final Iterable<Type> types = const [
    CreateTranslationDto,
    _$CreateTranslationDto,
  ];

  @override
  final String wireName = r'CreateTranslationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTranslationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'language';
    yield serializers.serialize(
      object.language,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateTranslationDto object, {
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
    required CreateTranslationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.key = valueDes;
          break;
        case r'language':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.language = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateTranslationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTranslationDtoBuilder();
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
