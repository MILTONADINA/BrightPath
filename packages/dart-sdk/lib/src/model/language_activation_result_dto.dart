//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'language_activation_result_dto.g.dart';

/// LanguageActivationResultDto
///
/// Properties:
/// * [id]
/// * [languageCode]
/// * [direction]
/// * [replayed] - True when the intent had already been recorded
@BuiltValue()
abstract class LanguageActivationResultDto
    implements
        Built<LanguageActivationResultDto, LanguageActivationResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'language_code')
  String get languageCode;

  @BuiltValueField(wireName: r'direction')
  LanguageActivationResultDtoDirectionEnum get direction;
  // enum directionEnum {  ltr,  rtl,  };

  /// True when the intent had already been recorded
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  LanguageActivationResultDto._();

  factory LanguageActivationResultDto([
    void updates(LanguageActivationResultDtoBuilder b),
  ]) = _$LanguageActivationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LanguageActivationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LanguageActivationResultDto> get serializer =>
      _$LanguageActivationResultDtoSerializer();
}

class _$LanguageActivationResultDtoSerializer
    implements PrimitiveSerializer<LanguageActivationResultDto> {
  @override
  final Iterable<Type> types = const [
    LanguageActivationResultDto,
    _$LanguageActivationResultDto,
  ];

  @override
  final String wireName = r'LanguageActivationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LanguageActivationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'language_code';
    yield serializers.serialize(
      object.languageCode,
      specifiedType: const FullType(String),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(LanguageActivationResultDtoDirectionEnum),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LanguageActivationResultDto object, {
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
    required LanguageActivationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LanguageActivationResultDtoDirectionEnum,
                    ),
                  )
                  as LanguageActivationResultDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LanguageActivationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LanguageActivationResultDtoBuilder();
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

class LanguageActivationResultDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ltr')
  static const LanguageActivationResultDtoDirectionEnum ltr =
      _$languageActivationResultDtoDirectionEnum_ltr;
  @BuiltValueEnumConst(wireName: r'rtl')
  static const LanguageActivationResultDtoDirectionEnum rtl =
      _$languageActivationResultDtoDirectionEnum_rtl;

  static Serializer<LanguageActivationResultDtoDirectionEnum> get serializer =>
      _$languageActivationResultDtoDirectionEnumSerializer;

  const LanguageActivationResultDtoDirectionEnum._(String name) : super(name);

  static BuiltSet<LanguageActivationResultDtoDirectionEnum> get values =>
      _$languageActivationResultDtoDirectionEnumValues;
  static LanguageActivationResultDtoDirectionEnum valueOf(String name) =>
      _$languageActivationResultDtoDirectionEnumValueOf(name);
}
