//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_decision_support_bias_evaluation_view.g.dart';

/// ConductDecisionSupportBiasEvaluationView
///
/// Properties:
/// * [method]
/// * [screenedSources]
/// * [excludedCategories] - Protected or proxy attribute categories refused as sources
/// * [passed] - Always true on a built proposal
@BuiltValue()
abstract class ConductDecisionSupportBiasEvaluationView
    implements
        Built<ConductDecisionSupportBiasEvaluationView,
            ConductDecisionSupportBiasEvaluationViewBuilder> {
  @BuiltValueField(wireName: r'method')
  ConductDecisionSupportBiasEvaluationViewMethodEnum get method;
  // enum methodEnum {  protected_source_screen,  };

  @BuiltValueField(wireName: r'screenedSources')
  BuiltList<String> get screenedSources;

  /// Protected or proxy attribute categories refused as sources
  @BuiltValueField(wireName: r'excludedCategories')
  BuiltList<String> get excludedCategories;

  /// Always true on a built proposal
  @BuiltValueField(wireName: r'passed')
  bool get passed;

  ConductDecisionSupportBiasEvaluationView._();

  factory ConductDecisionSupportBiasEvaluationView(
          [void updates(ConductDecisionSupportBiasEvaluationViewBuilder b)]) =
      _$ConductDecisionSupportBiasEvaluationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductDecisionSupportBiasEvaluationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductDecisionSupportBiasEvaluationView> get serializer =>
      _$ConductDecisionSupportBiasEvaluationViewSerializer();
}

class _$ConductDecisionSupportBiasEvaluationViewSerializer
    implements PrimitiveSerializer<ConductDecisionSupportBiasEvaluationView> {
  @override
  final Iterable<Type> types = const [
    ConductDecisionSupportBiasEvaluationView,
    _$ConductDecisionSupportBiasEvaluationView
  ];

  @override
  final String wireName = r'ConductDecisionSupportBiasEvaluationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductDecisionSupportBiasEvaluationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType:
          const FullType(ConductDecisionSupportBiasEvaluationViewMethodEnum),
    );
    yield r'screenedSources';
    yield serializers.serialize(
      object.screenedSources,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'excludedCategories';
    yield serializers.serialize(
      object.excludedCategories,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'passed';
    yield serializers.serialize(
      object.passed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductDecisionSupportBiasEvaluationView object, {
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
    required ConductDecisionSupportBiasEvaluationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'method':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                ConductDecisionSupportBiasEvaluationViewMethodEnum),
          ) as ConductDecisionSupportBiasEvaluationViewMethodEnum;
          result.method = valueDes;
          break;
        case r'screenedSources':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.screenedSources.replace(valueDes);
          break;
        case r'excludedCategories':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.excludedCategories.replace(valueDes);
          break;
        case r'passed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.passed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductDecisionSupportBiasEvaluationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductDecisionSupportBiasEvaluationViewBuilder();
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

class ConductDecisionSupportBiasEvaluationViewMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'protected_source_screen')
  static const ConductDecisionSupportBiasEvaluationViewMethodEnum
      protectedSourceScreen =
      _$conductDecisionSupportBiasEvaluationViewMethodEnum_protectedSourceScreen;

  static Serializer<ConductDecisionSupportBiasEvaluationViewMethodEnum>
      get serializer =>
          _$conductDecisionSupportBiasEvaluationViewMethodEnumSerializer;

  const ConductDecisionSupportBiasEvaluationViewMethodEnum._(String name)
      : super(name);

  static BuiltSet<ConductDecisionSupportBiasEvaluationViewMethodEnum>
      get values => _$conductDecisionSupportBiasEvaluationViewMethodEnumValues;
  static ConductDecisionSupportBiasEvaluationViewMethodEnum valueOf(
          String name) =>
      _$conductDecisionSupportBiasEvaluationViewMethodEnumValueOf(name);
}
