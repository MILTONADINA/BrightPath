//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_choice_dto.g.dart';

/// GovernedChoiceDto
///
/// Properties:
/// * [value]
/// * [label]
@BuiltValue()
abstract class GovernedChoiceDto
    implements Built<GovernedChoiceDto, GovernedChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'label')
  String get label;

  GovernedChoiceDto._();

  factory GovernedChoiceDto([void updates(GovernedChoiceDtoBuilder b)]) =
      _$GovernedChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedChoiceDto> get serializer =>
      _$GovernedChoiceDtoSerializer();
}

class _$GovernedChoiceDtoSerializer
    implements PrimitiveSerializer<GovernedChoiceDto> {
  @override
  final Iterable<Type> types = const [GovernedChoiceDto, _$GovernedChoiceDto];

  @override
  final String wireName = r'GovernedChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedChoiceDto object, {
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
    required GovernedChoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'value':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.value = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GovernedChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedChoiceDtoBuilder();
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
