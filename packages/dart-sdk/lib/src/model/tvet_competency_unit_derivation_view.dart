//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_unit_derivation_view.g.dart';

/// TvetCompetencyUnitDerivationView
///
/// Properties:
/// * [ruleVersionId]
/// * [componentOutcomeIds]
@BuiltValue()
abstract class TvetCompetencyUnitDerivationView
    implements
        Built<
          TvetCompetencyUnitDerivationView,
          TvetCompetencyUnitDerivationViewBuilder
        > {
  @BuiltValueField(wireName: r'ruleVersionId')
  String get ruleVersionId;

  @BuiltValueField(wireName: r'componentOutcomeIds')
  BuiltList<String> get componentOutcomeIds;

  TvetCompetencyUnitDerivationView._();

  factory TvetCompetencyUnitDerivationView([
    void updates(TvetCompetencyUnitDerivationViewBuilder b),
  ]) = _$TvetCompetencyUnitDerivationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyUnitDerivationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyUnitDerivationView> get serializer =>
      _$TvetCompetencyUnitDerivationViewSerializer();
}

class _$TvetCompetencyUnitDerivationViewSerializer
    implements PrimitiveSerializer<TvetCompetencyUnitDerivationView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyUnitDerivationView,
    _$TvetCompetencyUnitDerivationView,
  ];

  @override
  final String wireName = r'TvetCompetencyUnitDerivationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyUnitDerivationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ruleVersionId';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'componentOutcomeIds';
    yield serializers.serialize(
      object.componentOutcomeIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyUnitDerivationView object, {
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
    required TvetCompetencyUnitDerivationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ruleVersionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleVersionId = valueDes;
          break;
        case r'componentOutcomeIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.componentOutcomeIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyUnitDerivationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyUnitDerivationViewBuilder();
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
