//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activate_language_dto.g.dart';

/// ActivateLanguageDto
///
/// Properties:
/// * [intentId] - Idempotency intent id
/// * [languageCode]
@BuiltValue()
abstract class ActivateLanguageDto
    implements Built<ActivateLanguageDto, ActivateLanguageDtoBuilder> {
  /// Idempotency intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'language_code')
  String get languageCode;

  ActivateLanguageDto._();

  factory ActivateLanguageDto([void updates(ActivateLanguageDtoBuilder b)]) =
      _$ActivateLanguageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivateLanguageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivateLanguageDto> get serializer =>
      _$ActivateLanguageDtoSerializer();
}

class _$ActivateLanguageDtoSerializer
    implements PrimitiveSerializer<ActivateLanguageDto> {
  @override
  final Iterable<Type> types = const [
    ActivateLanguageDto,
    _$ActivateLanguageDto,
  ];

  @override
  final String wireName = r'ActivateLanguageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivateLanguageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'language_code';
    yield serializers.serialize(
      object.languageCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivateLanguageDto object, {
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
    required ActivateLanguageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'language_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.languageCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivateLanguageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivateLanguageDtoBuilder();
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
