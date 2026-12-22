//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_decision_support_bias_evaluation_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_decision_support_proposal_view.g.dart';

/// ConductDecisionSupportProposalView
///
/// Properties:
/// * [kind]
/// * [decides] - Always false
/// * [automatic] - Always false
/// * [explanation]
/// * [sourceFields]
/// * [recommendedEffect] - No model recommendation is supplied on this route (null)
/// * [visibleTo]
/// * [biasEvaluation]
@BuiltValue()
abstract class ConductDecisionSupportProposalView
    implements
        Built<ConductDecisionSupportProposalView,
            ConductDecisionSupportProposalViewBuilder> {
  @BuiltValueField(wireName: r'kind')
  ConductDecisionSupportProposalViewKindEnum get kind;
  // enum kindEnum {  decision_support,  };

  /// Always false
  @BuiltValueField(wireName: r'decides')
  bool get decides;

  /// Always false
  @BuiltValueField(wireName: r'automatic')
  bool get automatic;

  @BuiltValueField(wireName: r'explanation')
  String get explanation;

  @BuiltValueField(wireName: r'sourceFields')
  BuiltList<String> get sourceFields;

  /// No model recommendation is supplied on this route (null)
  @BuiltValueField(wireName: r'recommendedEffect')
  String? get recommendedEffect;

  @BuiltValueField(wireName: r'visibleTo')
  ConductDecisionSupportProposalViewVisibleToEnum get visibleTo;
  // enum visibleToEnum {  entitled_reviewers,  };

  @BuiltValueField(wireName: r'biasEvaluation')
  ConductDecisionSupportBiasEvaluationView get biasEvaluation;

  ConductDecisionSupportProposalView._();

  factory ConductDecisionSupportProposalView(
          [void updates(ConductDecisionSupportProposalViewBuilder b)]) =
      _$ConductDecisionSupportProposalView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductDecisionSupportProposalViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductDecisionSupportProposalView> get serializer =>
      _$ConductDecisionSupportProposalViewSerializer();
}

class _$ConductDecisionSupportProposalViewSerializer
    implements PrimitiveSerializer<ConductDecisionSupportProposalView> {
  @override
  final Iterable<Type> types = const [
    ConductDecisionSupportProposalView,
    _$ConductDecisionSupportProposalView
  ];

  @override
  final String wireName = r'ConductDecisionSupportProposalView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductDecisionSupportProposalView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(ConductDecisionSupportProposalViewKindEnum),
    );
    yield r'decides';
    yield serializers.serialize(
      object.decides,
      specifiedType: const FullType(bool),
    );
    yield r'automatic';
    yield serializers.serialize(
      object.automatic,
      specifiedType: const FullType(bool),
    );
    yield r'explanation';
    yield serializers.serialize(
      object.explanation,
      specifiedType: const FullType(String),
    );
    yield r'sourceFields';
    yield serializers.serialize(
      object.sourceFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'recommendedEffect';
    yield object.recommendedEffect == null
        ? null
        : serializers.serialize(
            object.recommendedEffect,
            specifiedType: const FullType.nullable(String),
          );
    yield r'visibleTo';
    yield serializers.serialize(
      object.visibleTo,
      specifiedType:
          const FullType(ConductDecisionSupportProposalViewVisibleToEnum),
    );
    yield r'biasEvaluation';
    yield serializers.serialize(
      object.biasEvaluation,
      specifiedType: const FullType(ConductDecisionSupportBiasEvaluationView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductDecisionSupportProposalView object, {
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
    required ConductDecisionSupportProposalViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ConductDecisionSupportProposalViewKindEnum),
          ) as ConductDecisionSupportProposalViewKindEnum;
          result.kind = valueDes;
          break;
        case r'decides':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.decides = valueDes;
          break;
        case r'automatic':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.automatic = valueDes;
          break;
        case r'explanation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.explanation = valueDes;
          break;
        case r'sourceFields':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.sourceFields.replace(valueDes);
          break;
        case r'recommendedEffect':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.recommendedEffect = valueDes;
          break;
        case r'visibleTo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ConductDecisionSupportProposalViewVisibleToEnum),
          ) as ConductDecisionSupportProposalViewVisibleToEnum;
          result.visibleTo = valueDes;
          break;
        case r'biasEvaluation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ConductDecisionSupportBiasEvaluationView),
          ) as ConductDecisionSupportBiasEvaluationView;
          result.biasEvaluation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductDecisionSupportProposalView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductDecisionSupportProposalViewBuilder();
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

class ConductDecisionSupportProposalViewKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'decision_support')
  static const ConductDecisionSupportProposalViewKindEnum decisionSupport =
      _$conductDecisionSupportProposalViewKindEnum_decisionSupport;

  static Serializer<ConductDecisionSupportProposalViewKindEnum>
      get serializer => _$conductDecisionSupportProposalViewKindEnumSerializer;

  const ConductDecisionSupportProposalViewKindEnum._(String name) : super(name);

  static BuiltSet<ConductDecisionSupportProposalViewKindEnum> get values =>
      _$conductDecisionSupportProposalViewKindEnumValues;
  static ConductDecisionSupportProposalViewKindEnum valueOf(String name) =>
      _$conductDecisionSupportProposalViewKindEnumValueOf(name);
}

class ConductDecisionSupportProposalViewVisibleToEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'entitled_reviewers')
  static const ConductDecisionSupportProposalViewVisibleToEnum
      entitledReviewers =
      _$conductDecisionSupportProposalViewVisibleToEnum_entitledReviewers;

  static Serializer<ConductDecisionSupportProposalViewVisibleToEnum>
      get serializer =>
          _$conductDecisionSupportProposalViewVisibleToEnumSerializer;

  const ConductDecisionSupportProposalViewVisibleToEnum._(String name)
      : super(name);

  static BuiltSet<ConductDecisionSupportProposalViewVisibleToEnum> get values =>
      _$conductDecisionSupportProposalViewVisibleToEnumValues;
  static ConductDecisionSupportProposalViewVisibleToEnum valueOf(String name) =>
      _$conductDecisionSupportProposalViewVisibleToEnumValueOf(name);
}
