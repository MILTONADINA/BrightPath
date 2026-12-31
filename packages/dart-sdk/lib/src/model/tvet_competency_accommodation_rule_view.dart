//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_accommodation_rule_view.g.dart';

/// TvetCompetencyAccommodationRuleView
///
/// Properties:
/// * [key]
/// * [componentKey]
/// * [evidenceForm]
@BuiltValue()
abstract class TvetCompetencyAccommodationRuleView
    implements
        Built<TvetCompetencyAccommodationRuleView,
            TvetCompetencyAccommodationRuleViewBuilder> {
  @BuiltValueField(wireName: r'key')
  String get key;

  @BuiltValueField(wireName: r'componentKey')
  String get componentKey;

  @BuiltValueField(wireName: r'evidenceForm')
  String get evidenceForm;

  TvetCompetencyAccommodationRuleView._();

  factory TvetCompetencyAccommodationRuleView(
          [void updates(TvetCompetencyAccommodationRuleViewBuilder b)]) =
      _$TvetCompetencyAccommodationRuleView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAccommodationRuleViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAccommodationRuleView> get serializer =>
      _$TvetCompetencyAccommodationRuleViewSerializer();
}

class _$TvetCompetencyAccommodationRuleViewSerializer
    implements PrimitiveSerializer<TvetCompetencyAccommodationRuleView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAccommodationRuleView,
    _$TvetCompetencyAccommodationRuleView
  ];

  @override
  final String wireName = r'TvetCompetencyAccommodationRuleView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAccommodationRuleView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'componentKey';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'evidenceForm';
    yield serializers.serialize(
      object.evidenceForm,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAccommodationRuleView object, {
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
    required TvetCompetencyAccommodationRuleViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.key = valueDes;
          break;
        case r'componentKey':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.componentKey = valueDes;
          break;
        case r'evidenceForm':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceForm = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyAccommodationRuleView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAccommodationRuleViewBuilder();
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
