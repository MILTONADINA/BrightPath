//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_choice_dto.g.dart';

/// PlanChoiceDto
///
/// Properties:
/// * [name]
/// * [value]
@BuiltValue()
abstract class PlanChoiceDto
    implements Built<PlanChoiceDto, PlanChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'value')
  String get value;

  PlanChoiceDto._();

  factory PlanChoiceDto([void updates(PlanChoiceDtoBuilder b)]) =
      _$PlanChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanChoiceDto> get serializer =>
      _$PlanChoiceDtoSerializer();
}

class _$PlanChoiceDtoSerializer implements PrimitiveSerializer<PlanChoiceDto> {
  @override
  final Iterable<Type> types = const [PlanChoiceDto, _$PlanChoiceDto];

  @override
  final String wireName = r'PlanChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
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
    PlanChoiceDto object, {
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
    required PlanChoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'value':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  PlanChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanChoiceDtoBuilder();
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
