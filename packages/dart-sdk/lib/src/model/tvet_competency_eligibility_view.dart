//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_eligibility_view.g.dart';

/// TvetCompetencyEligibilityView
///
/// Properties:
/// * [result]
/// * [ruleVersionId]
/// * [requiredUnitKeys]
/// * [unmetUnitKeys]
/// * [evidenceOutcomeIds]
@BuiltValue()
abstract class TvetCompetencyEligibilityView
    implements
        Built<
          TvetCompetencyEligibilityView,
          TvetCompetencyEligibilityViewBuilder
        > {
  @BuiltValueField(wireName: r'result')
  TvetCompetencyEligibilityViewResultEnum get result;
  // enum resultEnum {  no_rule,  eligible,  not_eligible,  };

  @BuiltValueField(wireName: r'ruleVersionId')
  String? get ruleVersionId;

  @BuiltValueField(wireName: r'requiredUnitKeys')
  BuiltList<String>? get requiredUnitKeys;

  @BuiltValueField(wireName: r'unmetUnitKeys')
  BuiltList<String>? get unmetUnitKeys;

  @BuiltValueField(wireName: r'evidenceOutcomeIds')
  BuiltList<String>? get evidenceOutcomeIds;

  TvetCompetencyEligibilityView._();

  factory TvetCompetencyEligibilityView([
    void updates(TvetCompetencyEligibilityViewBuilder b),
  ]) = _$TvetCompetencyEligibilityView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyEligibilityViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyEligibilityView> get serializer =>
      _$TvetCompetencyEligibilityViewSerializer();
}

class _$TvetCompetencyEligibilityViewSerializer
    implements PrimitiveSerializer<TvetCompetencyEligibilityView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyEligibilityView,
    _$TvetCompetencyEligibilityView,
  ];

  @override
  final String wireName = r'TvetCompetencyEligibilityView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyEligibilityView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(TvetCompetencyEligibilityViewResultEnum),
    );
    if (object.ruleVersionId != null) {
      yield r'ruleVersionId';
      yield serializers.serialize(
        object.ruleVersionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.requiredUnitKeys != null) {
      yield r'requiredUnitKeys';
      yield serializers.serialize(
        object.requiredUnitKeys,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.unmetUnitKeys != null) {
      yield r'unmetUnitKeys';
      yield serializers.serialize(
        object.unmetUnitKeys,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.evidenceOutcomeIds != null) {
      yield r'evidenceOutcomeIds';
      yield serializers.serialize(
        object.evidenceOutcomeIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyEligibilityView object, {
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
    required TvetCompetencyEligibilityViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyEligibilityViewResultEnum,
                    ),
                  )
                  as TvetCompetencyEligibilityViewResultEnum;
          result.result = valueDes;
          break;
        case r'ruleVersionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleVersionId = valueDes;
          break;
        case r'requiredUnitKeys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requiredUnitKeys.replace(valueDes);
          break;
        case r'unmetUnitKeys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.unmetUnitKeys.replace(valueDes);
          break;
        case r'evidenceOutcomeIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceOutcomeIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyEligibilityView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyEligibilityViewBuilder();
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

class TvetCompetencyEligibilityViewResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'no_rule')
  static const TvetCompetencyEligibilityViewResultEnum noRule =
      _$tvetCompetencyEligibilityViewResultEnum_noRule;
  @BuiltValueEnumConst(wireName: r'eligible')
  static const TvetCompetencyEligibilityViewResultEnum eligible =
      _$tvetCompetencyEligibilityViewResultEnum_eligible;
  @BuiltValueEnumConst(wireName: r'not_eligible')
  static const TvetCompetencyEligibilityViewResultEnum notEligible =
      _$tvetCompetencyEligibilityViewResultEnum_notEligible;

  static Serializer<TvetCompetencyEligibilityViewResultEnum> get serializer =>
      _$tvetCompetencyEligibilityViewResultEnumSerializer;

  const TvetCompetencyEligibilityViewResultEnum._(String name) : super(name);

  static BuiltSet<TvetCompetencyEligibilityViewResultEnum> get values =>
      _$tvetCompetencyEligibilityViewResultEnumValues;
  static TvetCompetencyEligibilityViewResultEnum valueOf(String name) =>
      _$tvetCompetencyEligibilityViewResultEnumValueOf(name);
}
