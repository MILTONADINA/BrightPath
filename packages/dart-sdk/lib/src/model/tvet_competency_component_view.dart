//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_component_view.g.dart';

/// TvetCompetencyComponentView
///
/// Properties:
/// * [key]
/// * [evidenceForms]
@BuiltValue()
abstract class TvetCompetencyComponentView
    implements
        Built<TvetCompetencyComponentView, TvetCompetencyComponentViewBuilder> {
  @BuiltValueField(wireName: r'key')
  String get key;

  @BuiltValueField(wireName: r'evidenceForms')
  BuiltList<String> get evidenceForms;

  TvetCompetencyComponentView._();

  factory TvetCompetencyComponentView(
          [void updates(TvetCompetencyComponentViewBuilder b)]) =
      _$TvetCompetencyComponentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyComponentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyComponentView> get serializer =>
      _$TvetCompetencyComponentViewSerializer();
}

class _$TvetCompetencyComponentViewSerializer
    implements PrimitiveSerializer<TvetCompetencyComponentView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyComponentView,
    _$TvetCompetencyComponentView
  ];

  @override
  final String wireName = r'TvetCompetencyComponentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyComponentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'evidenceForms';
    yield serializers.serialize(
      object.evidenceForms,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyComponentView object, {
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
    required TvetCompetencyComponentViewBuilder result,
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
        case r'evidenceForms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.evidenceForms.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyComponentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyComponentViewBuilder();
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
