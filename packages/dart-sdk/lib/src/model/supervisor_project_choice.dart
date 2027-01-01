//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supervisor_project_choice.g.dart';

/// SupervisorProjectChoice
///
/// Properties:
/// * [id]
/// * [label]
/// * [version]
@BuiltValue()
abstract class SupervisorProjectChoice
    implements Built<SupervisorProjectChoice, SupervisorProjectChoiceBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'version')
  num get version;

  SupervisorProjectChoice._();

  factory SupervisorProjectChoice(
          [void updates(SupervisorProjectChoiceBuilder b)]) =
      _$SupervisorProjectChoice;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupervisorProjectChoiceBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupervisorProjectChoice> get serializer =>
      _$SupervisorProjectChoiceSerializer();
}

class _$SupervisorProjectChoiceSerializer
    implements PrimitiveSerializer<SupervisorProjectChoice> {
  @override
  final Iterable<Type> types = const [
    SupervisorProjectChoice,
    _$SupervisorProjectChoice
  ];

  @override
  final String wireName = r'SupervisorProjectChoice';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupervisorProjectChoice object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupervisorProjectChoice object, {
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
    required SupervisorProjectChoiceBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupervisorProjectChoice deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupervisorProjectChoiceBuilder();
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
