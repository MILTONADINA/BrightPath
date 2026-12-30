//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/governance_page_meta.dart';
import 'package:brightpath_api/src/model/decision_vocabulary_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decision_vocabulary_page.g.dart';

/// DecisionVocabularyPage
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class DecisionVocabularyPage
    implements Built<DecisionVocabularyPage, DecisionVocabularyPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<DecisionVocabularyView> get data;

  @BuiltValueField(wireName: r'meta')
  GovernancePageMeta get meta;

  DecisionVocabularyPage._();

  factory DecisionVocabularyPage(
          [void updates(DecisionVocabularyPageBuilder b)]) =
      _$DecisionVocabularyPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecisionVocabularyPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecisionVocabularyPage> get serializer =>
      _$DecisionVocabularyPageSerializer();
}

class _$DecisionVocabularyPageSerializer
    implements PrimitiveSerializer<DecisionVocabularyPage> {
  @override
  final Iterable<Type> types = const [
    DecisionVocabularyPage,
    _$DecisionVocabularyPage
  ];

  @override
  final String wireName = r'DecisionVocabularyPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecisionVocabularyPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(DecisionVocabularyView)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(GovernancePageMeta),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DecisionVocabularyPage object, {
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
    required DecisionVocabularyPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(DecisionVocabularyView)]),
          ) as BuiltList<DecisionVocabularyView>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GovernancePageMeta),
          ) as GovernancePageMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecisionVocabularyPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecisionVocabularyPageBuilder();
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
