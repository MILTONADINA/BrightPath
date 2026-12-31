//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_award_rule_view.g.dart';

/// TvetCompetencyAwardRuleView
///
/// Properties:
/// * [requiredUnitKeys]
@BuiltValue()
abstract class TvetCompetencyAwardRuleView
    implements
        Built<TvetCompetencyAwardRuleView, TvetCompetencyAwardRuleViewBuilder> {
  @BuiltValueField(wireName: r'requiredUnitKeys')
  BuiltList<String> get requiredUnitKeys;

  TvetCompetencyAwardRuleView._();

  factory TvetCompetencyAwardRuleView(
          [void updates(TvetCompetencyAwardRuleViewBuilder b)]) =
      _$TvetCompetencyAwardRuleView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAwardRuleViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAwardRuleView> get serializer =>
      _$TvetCompetencyAwardRuleViewSerializer();
}

class _$TvetCompetencyAwardRuleViewSerializer
    implements PrimitiveSerializer<TvetCompetencyAwardRuleView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAwardRuleView,
    _$TvetCompetencyAwardRuleView
  ];

  @override
  final String wireName = r'TvetCompetencyAwardRuleView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAwardRuleView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'requiredUnitKeys';
    yield serializers.serialize(
      object.requiredUnitKeys,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAwardRuleView object, {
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
    required TvetCompetencyAwardRuleViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'requiredUnitKeys':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredUnitKeys.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyAwardRuleView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAwardRuleViewBuilder();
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
