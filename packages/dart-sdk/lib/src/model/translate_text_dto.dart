//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'translate_text_dto.g.dart';

/// TranslateTextDto
///
/// Properties:
/// * [text] - Text to translate
/// * [from] - Source language
/// * [to] - Target language
@BuiltValue()
abstract class TranslateTextDto
    implements Built<TranslateTextDto, TranslateTextDtoBuilder> {
  /// Text to translate
  @BuiltValueField(wireName: r'text')
  String get text;

  /// Source language
  @BuiltValueField(wireName: r'from')
  TranslateTextDtoFromEnum get from;
  // enum fromEnum {  en,  fr,  sw,  };

  /// Target language
  @BuiltValueField(wireName: r'to')
  TranslateTextDtoToEnum get to;
  // enum toEnum {  en,  fr,  sw,  };

  TranslateTextDto._();

  factory TranslateTextDto([void updates(TranslateTextDtoBuilder b)]) =
      _$TranslateTextDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranslateTextDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranslateTextDto> get serializer =>
      _$TranslateTextDtoSerializer();
}

class _$TranslateTextDtoSerializer
    implements PrimitiveSerializer<TranslateTextDto> {
  @override
  final Iterable<Type> types = const [TranslateTextDto, _$TranslateTextDto];

  @override
  final String wireName = r'TranslateTextDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranslateTextDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'text';
    yield serializers.serialize(
      object.text,
      specifiedType: const FullType(String),
    );
    yield r'from';
    yield serializers.serialize(
      object.from,
      specifiedType: const FullType(TranslateTextDtoFromEnum),
    );
    yield r'to';
    yield serializers.serialize(
      object.to,
      specifiedType: const FullType(TranslateTextDtoToEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranslateTextDto object, {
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
    required TranslateTextDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.text = valueDes;
          break;
        case r'from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TranslateTextDtoFromEnum),
                  )
                  as TranslateTextDtoFromEnum;
          result.from = valueDes;
          break;
        case r'to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TranslateTextDtoToEnum),
                  )
                  as TranslateTextDtoToEnum;
          result.to = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranslateTextDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranslateTextDtoBuilder();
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

class TranslateTextDtoFromEnum extends EnumClass {
  /// Source language
  @BuiltValueEnumConst(wireName: r'en')
  static const TranslateTextDtoFromEnum en = _$translateTextDtoFromEnum_en;

  /// Source language
  @BuiltValueEnumConst(wireName: r'fr')
  static const TranslateTextDtoFromEnum fr = _$translateTextDtoFromEnum_fr;

  /// Source language
  @BuiltValueEnumConst(wireName: r'sw')
  static const TranslateTextDtoFromEnum sw = _$translateTextDtoFromEnum_sw;

  static Serializer<TranslateTextDtoFromEnum> get serializer =>
      _$translateTextDtoFromEnumSerializer;

  const TranslateTextDtoFromEnum._(String name) : super(name);

  static BuiltSet<TranslateTextDtoFromEnum> get values =>
      _$translateTextDtoFromEnumValues;
  static TranslateTextDtoFromEnum valueOf(String name) =>
      _$translateTextDtoFromEnumValueOf(name);
}

class TranslateTextDtoToEnum extends EnumClass {
  /// Target language
  @BuiltValueEnumConst(wireName: r'en')
  static const TranslateTextDtoToEnum en = _$translateTextDtoToEnum_en;

  /// Target language
  @BuiltValueEnumConst(wireName: r'fr')
  static const TranslateTextDtoToEnum fr = _$translateTextDtoToEnum_fr;

  /// Target language
  @BuiltValueEnumConst(wireName: r'sw')
  static const TranslateTextDtoToEnum sw = _$translateTextDtoToEnum_sw;

  static Serializer<TranslateTextDtoToEnum> get serializer =>
      _$translateTextDtoToEnumSerializer;

  const TranslateTextDtoToEnum._(String name) : super(name);

  static BuiltSet<TranslateTextDtoToEnum> get values =>
      _$translateTextDtoToEnumValues;
  static TranslateTextDtoToEnum valueOf(String name) =>
      _$translateTextDtoToEnumValueOf(name);
}
