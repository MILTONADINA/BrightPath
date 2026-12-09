//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_rules_composition_component_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_composition_rule_dto.g.dart';

/// InstitutionRulesCompositionRuleDto
///
/// Properties:
/// * [operator_]
/// * [components]
/// * [awardTerm]
/// * [notAwardedTerm]
@BuiltValue()
abstract class InstitutionRulesCompositionRuleDto
    implements
        Built<
          InstitutionRulesCompositionRuleDto,
          InstitutionRulesCompositionRuleDtoBuilder
        > {
  @BuiltValueField(wireName: r'operator')
  InstitutionRulesCompositionRuleDtoOperator_Enum get operator_;
  // enum operator_Enum {  all_of,  any_of,  };

  @BuiltValueField(wireName: r'components')
  BuiltList<InstitutionRulesCompositionComponentDto> get components;

  @BuiltValueField(wireName: r'award_term')
  String get awardTerm;

  @BuiltValueField(wireName: r'not_awarded_term')
  String get notAwardedTerm;

  InstitutionRulesCompositionRuleDto._();

  factory InstitutionRulesCompositionRuleDto([
    void updates(InstitutionRulesCompositionRuleDtoBuilder b),
  ]) = _$InstitutionRulesCompositionRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCompositionRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCompositionRuleDto> get serializer =>
      _$InstitutionRulesCompositionRuleDtoSerializer();
}

class _$InstitutionRulesCompositionRuleDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCompositionRuleDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCompositionRuleDto,
    _$InstitutionRulesCompositionRuleDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCompositionRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCompositionRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operator';
    yield serializers.serialize(
      object.operator_,
      specifiedType: const FullType(
        InstitutionRulesCompositionRuleDtoOperator_Enum,
      ),
    );
    yield r'components';
    yield serializers.serialize(
      object.components,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionRulesCompositionComponentDto),
      ]),
    );
    yield r'award_term';
    yield serializers.serialize(
      object.awardTerm,
      specifiedType: const FullType(String),
    );
    yield r'not_awarded_term';
    yield serializers.serialize(
      object.notAwardedTerm,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCompositionRuleDto object, {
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
    required InstitutionRulesCompositionRuleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionRulesCompositionRuleDtoOperator_Enum,
                    ),
                  )
                  as InstitutionRulesCompositionRuleDtoOperator_Enum;
          result.operator_ = valueDes;
          break;
        case r'components':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InstitutionRulesCompositionComponentDto),
                    ]),
                  )
                  as BuiltList<InstitutionRulesCompositionComponentDto>;
          result.components.replace(valueDes);
          break;
        case r'award_term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardTerm = valueDes;
          break;
        case r'not_awarded_term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notAwardedTerm = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesCompositionRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCompositionRuleDtoBuilder();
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

class InstitutionRulesCompositionRuleDtoOperator_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'all_of')
  static const InstitutionRulesCompositionRuleDtoOperator_Enum allOf =
      _$institutionRulesCompositionRuleDtoOperatorEnum_allOf;
  @BuiltValueEnumConst(wireName: r'any_of')
  static const InstitutionRulesCompositionRuleDtoOperator_Enum anyOf =
      _$institutionRulesCompositionRuleDtoOperatorEnum_anyOf;

  static Serializer<InstitutionRulesCompositionRuleDtoOperator_Enum>
  get serializer => _$institutionRulesCompositionRuleDtoOperatorEnumSerializer;

  const InstitutionRulesCompositionRuleDtoOperator_Enum._(String name)
    : super(name);

  static BuiltSet<InstitutionRulesCompositionRuleDtoOperator_Enum> get values =>
      _$institutionRulesCompositionRuleDtoOperatorEnumValues;
  static InstitutionRulesCompositionRuleDtoOperator_Enum valueOf(String name) =>
      _$institutionRulesCompositionRuleDtoOperatorEnumValueOf(name);
}
