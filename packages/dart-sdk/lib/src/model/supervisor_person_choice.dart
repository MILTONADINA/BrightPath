//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supervisor_person_choice.g.dart';

/// SupervisorPersonChoice
///
/// Properties:
/// * [id]
/// * [label]
@BuiltValue()
abstract class SupervisorPersonChoice
    implements Built<SupervisorPersonChoice, SupervisorPersonChoiceBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'label')
  String get label;

  SupervisorPersonChoice._();

  factory SupervisorPersonChoice(
          [void updates(SupervisorPersonChoiceBuilder b)]) =
      _$SupervisorPersonChoice;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupervisorPersonChoiceBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupervisorPersonChoice> get serializer =>
      _$SupervisorPersonChoiceSerializer();
}

class _$SupervisorPersonChoiceSerializer
    implements PrimitiveSerializer<SupervisorPersonChoice> {
  @override
  final Iterable<Type> types = const [
    SupervisorPersonChoice,
    _$SupervisorPersonChoice
  ];

  @override
  final String wireName = r'SupervisorPersonChoice';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupervisorPersonChoice object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    SupervisorPersonChoice object, {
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
    required SupervisorPersonChoiceBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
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
  SupervisorPersonChoice deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupervisorPersonChoiceBuilder();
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
