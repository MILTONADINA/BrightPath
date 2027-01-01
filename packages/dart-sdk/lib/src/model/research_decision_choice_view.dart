//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_decision_choice_view.g.dart';

/// ResearchDecisionChoiceView
///
/// Properties:
/// * [id]
/// * [label]
@BuiltValue()
abstract class ResearchDecisionChoiceView
    implements
        Built<ResearchDecisionChoiceView, ResearchDecisionChoiceViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'label')
  String get label;

  ResearchDecisionChoiceView._();

  factory ResearchDecisionChoiceView(
          [void updates(ResearchDecisionChoiceViewBuilder b)]) =
      _$ResearchDecisionChoiceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchDecisionChoiceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchDecisionChoiceView> get serializer =>
      _$ResearchDecisionChoiceViewSerializer();
}

class _$ResearchDecisionChoiceViewSerializer
    implements PrimitiveSerializer<ResearchDecisionChoiceView> {
  @override
  final Iterable<Type> types = const [
    ResearchDecisionChoiceView,
    _$ResearchDecisionChoiceView
  ];

  @override
  final String wireName = r'ResearchDecisionChoiceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchDecisionChoiceView object, {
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
    ResearchDecisionChoiceView object, {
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
    required ResearchDecisionChoiceViewBuilder result,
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
  ResearchDecisionChoiceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchDecisionChoiceViewBuilder();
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
