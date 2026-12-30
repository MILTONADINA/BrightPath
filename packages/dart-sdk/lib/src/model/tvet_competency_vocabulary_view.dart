//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_vocabulary_view.g.dart';

/// TvetCompetencyVocabularyView
///
/// Properties:
/// * [competent]
/// * [notYetCompetent]
@BuiltValue()
abstract class TvetCompetencyVocabularyView
    implements
        Built<TvetCompetencyVocabularyView,
            TvetCompetencyVocabularyViewBuilder> {
  @BuiltValueField(wireName: r'competent')
  BuiltList<String> get competent;

  @BuiltValueField(wireName: r'notYetCompetent')
  BuiltList<String> get notYetCompetent;

  TvetCompetencyVocabularyView._();

  factory TvetCompetencyVocabularyView(
          [void updates(TvetCompetencyVocabularyViewBuilder b)]) =
      _$TvetCompetencyVocabularyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyVocabularyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyVocabularyView> get serializer =>
      _$TvetCompetencyVocabularyViewSerializer();
}

class _$TvetCompetencyVocabularyViewSerializer
    implements PrimitiveSerializer<TvetCompetencyVocabularyView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyVocabularyView,
    _$TvetCompetencyVocabularyView
  ];

  @override
  final String wireName = r'TvetCompetencyVocabularyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyVocabularyView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'competent';
    yield serializers.serialize(
      object.competent,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'notYetCompetent';
    yield serializers.serialize(
      object.notYetCompetent,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyVocabularyView object, {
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
    required TvetCompetencyVocabularyViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'competent':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.competent.replace(valueDes);
          break;
        case r'notYetCompetent':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.notYetCompetent.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyVocabularyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyVocabularyViewBuilder();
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
