//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_competency_composition_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_competency_accommodation_rule_view.dart';
import 'package:brightpath_api/src/model/tvet_competency_attempt_policy_view.dart';
import 'package:brightpath_api/src/model/tvet_competency_vocabulary_view.dart';
import 'package:brightpath_api/src/model/tvet_competency_component_view.dart';
import 'package:brightpath_api/src/model/tvet_competency_assessor_authority_view.dart';
import 'package:brightpath_api/src/model/tvet_competency_award_rule_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_rule_version_view.g.dart';

/// TvetCompetencyRuleVersionView
///
/// Properties:
/// * [id]
/// * [version]
/// * [vocabulary]
/// * [components]
/// * [composition]
/// * [accommodations]
/// * [assessorAuthority]
/// * [attemptPolicy]
/// * [awardRule]
@BuiltValue()
abstract class TvetCompetencyRuleVersionView
    implements
        Built<TvetCompetencyRuleVersionView,
            TvetCompetencyRuleVersionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'vocabulary')
  TvetCompetencyVocabularyView get vocabulary;

  @BuiltValueField(wireName: r'components')
  BuiltList<TvetCompetencyComponentView> get components;

  @BuiltValueField(wireName: r'composition')
  TvetCompetencyCompositionView get composition;

  @BuiltValueField(wireName: r'accommodations')
  BuiltList<TvetCompetencyAccommodationRuleView> get accommodations;

  @BuiltValueField(wireName: r'assessorAuthority')
  TvetCompetencyAssessorAuthorityView get assessorAuthority;

  @BuiltValueField(wireName: r'attemptPolicy')
  TvetCompetencyAttemptPolicyView? get attemptPolicy;

  @BuiltValueField(wireName: r'awardRule')
  TvetCompetencyAwardRuleView? get awardRule;

  TvetCompetencyRuleVersionView._();

  factory TvetCompetencyRuleVersionView(
          [void updates(TvetCompetencyRuleVersionViewBuilder b)]) =
      _$TvetCompetencyRuleVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyRuleVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyRuleVersionView> get serializer =>
      _$TvetCompetencyRuleVersionViewSerializer();
}

class _$TvetCompetencyRuleVersionViewSerializer
    implements PrimitiveSerializer<TvetCompetencyRuleVersionView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyRuleVersionView,
    _$TvetCompetencyRuleVersionView
  ];

  @override
  final String wireName = r'TvetCompetencyRuleVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyRuleVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'vocabulary';
    yield serializers.serialize(
      object.vocabulary,
      specifiedType: const FullType(TvetCompetencyVocabularyView),
    );
    yield r'components';
    yield serializers.serialize(
      object.components,
      specifiedType:
          const FullType(BuiltList, [FullType(TvetCompetencyComponentView)]),
    );
    yield r'composition';
    yield serializers.serialize(
      object.composition,
      specifiedType: const FullType(TvetCompetencyCompositionView),
    );
    yield r'accommodations';
    yield serializers.serialize(
      object.accommodations,
      specifiedType: const FullType(
          BuiltList, [FullType(TvetCompetencyAccommodationRuleView)]),
    );
    yield r'assessorAuthority';
    yield serializers.serialize(
      object.assessorAuthority,
      specifiedType: const FullType(TvetCompetencyAssessorAuthorityView),
    );
    yield r'attemptPolicy';
    yield object.attemptPolicy == null
        ? null
        : serializers.serialize(
            object.attemptPolicy,
            specifiedType:
                const FullType.nullable(TvetCompetencyAttemptPolicyView),
          );
    yield r'awardRule';
    yield object.awardRule == null
        ? null
        : serializers.serialize(
            object.awardRule,
            specifiedType: const FullType.nullable(TvetCompetencyAwardRuleView),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyRuleVersionView object, {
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
    required TvetCompetencyRuleVersionViewBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.version = valueDes;
          break;
        case r'vocabulary':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TvetCompetencyVocabularyView),
          ) as TvetCompetencyVocabularyView;
          result.vocabulary.replace(valueDes);
          break;
        case r'components':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TvetCompetencyComponentView)]),
          ) as BuiltList<TvetCompetencyComponentView>;
          result.components.replace(valueDes);
          break;
        case r'composition':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TvetCompetencyCompositionView),
          ) as TvetCompetencyCompositionView;
          result.composition.replace(valueDes);
          break;
        case r'accommodations':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TvetCompetencyAccommodationRuleView)]),
          ) as BuiltList<TvetCompetencyAccommodationRuleView>;
          result.accommodations.replace(valueDes);
          break;
        case r'assessorAuthority':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TvetCompetencyAssessorAuthorityView),
          ) as TvetCompetencyAssessorAuthorityView;
          result.assessorAuthority.replace(valueDes);
          break;
        case r'attemptPolicy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(TvetCompetencyAttemptPolicyView),
          ) as TvetCompetencyAttemptPolicyView?;
          if (valueDes == null) continue;
          result.attemptPolicy.replace(valueDes);
          break;
        case r'awardRule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(TvetCompetencyAwardRuleView),
          ) as TvetCompetencyAwardRuleView?;
          if (valueDes == null) continue;
          result.awardRule.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyRuleVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyRuleVersionViewBuilder();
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
