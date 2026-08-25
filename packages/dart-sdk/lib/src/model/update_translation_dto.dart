//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_translation_dto.g.dart';

/// UpdateTranslationDto
///
/// Properties:
/// * [key] - Translation key
/// * [language] - BCP-47 language code (e.g. en, sw, fr)
/// * [value] - Translated value
@BuiltValue()
abstract class UpdateTranslationDto
    implements Built<UpdateTranslationDto, UpdateTranslationDtoBuilder> {
  /// Translation key
  @BuiltValueField(wireName: r'key')
  String? get key;

  /// BCP-47 language code (e.g. en, sw, fr)
  @BuiltValueField(wireName: r'language')
  String? get language;

  /// Translated value
  @BuiltValueField(wireName: r'value')
  String? get value;

  UpdateTranslationDto._();

  factory UpdateTranslationDto([void updates(UpdateTranslationDtoBuilder b)]) =
      _$UpdateTranslationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTranslationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTranslationDto> get serializer =>
      _$UpdateTranslationDtoSerializer();
}

class _$UpdateTranslationDtoSerializer
    implements PrimitiveSerializer<UpdateTranslationDto> {
  @override
  final Iterable<Type> types = const [
    UpdateTranslationDto,
    _$UpdateTranslationDto,
  ];

  @override
  final String wireName = r'UpdateTranslationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTranslationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.key != null) {
      yield r'key';
      yield serializers.serialize(
        object.key,
        specifiedType: const FullType(String),
      );
    }
    if (object.language != null) {
      yield r'language';
      yield serializers.serialize(
        object.language,
        specifiedType: const FullType(String),
      );
    }
    if (object.value != null) {
      yield r'value';
      yield serializers.serialize(
        object.value,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateTranslationDto object, {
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
    required UpdateTranslationDtoBuilder result,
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
  UpdateTranslationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTranslationDtoBuilder();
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
