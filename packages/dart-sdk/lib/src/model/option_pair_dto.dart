//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'option_pair_dto.g.dart';

/// OptionPairDto
///
/// Properties:
/// * [subject]
/// * [other]
@BuiltValue()
abstract class OptionPairDto
    implements Built<OptionPairDto, OptionPairDtoBuilder> {
  @BuiltValueField(wireName: r'subject')
  String get subject;

  @BuiltValueField(wireName: r'other')
  String get other;

  OptionPairDto._();

  factory OptionPairDto([void updates(OptionPairDtoBuilder b)]) =
      _$OptionPairDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OptionPairDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OptionPairDto> get serializer =>
      _$OptionPairDtoSerializer();
}

class _$OptionPairDtoSerializer implements PrimitiveSerializer<OptionPairDto> {
  @override
  final Iterable<Type> types = const [OptionPairDto, _$OptionPairDto];

  @override
  final String wireName = r'OptionPairDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OptionPairDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'other';
    yield serializers.serialize(
      object.other,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OptionPairDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required OptionPairDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subject':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subject = valueDes;
          break;
        case r'other':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.other = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OptionPairDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OptionPairDtoBuilder();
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
