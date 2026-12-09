//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_employment_policy_dto.g.dart';

/// CreateEmploymentPolicyDto
///
/// Properties:
/// * [organizationId] - School (organization) the policy governs
/// * [jurisdiction] - Jurisdiction code (e.g. KE, NG-LA)
/// * [policyKind]
/// * [effectiveFrom] - Effective-from date (YYYY-MM-DD)
/// * [rules] - Competent-authority rule values as a JSON object
@BuiltValue()
abstract class CreateEmploymentPolicyDto
    implements
        Built<CreateEmploymentPolicyDto, CreateEmploymentPolicyDtoBuilder> {
  /// School (organization) the policy governs
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Jurisdiction code (e.g. KE, NG-LA)
  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  @BuiltValueField(wireName: r'policy_kind')
  CreateEmploymentPolicyDtoPolicyKindEnum get policyKind;
  // enum policyKindEnum {  resignation,  contract_end,  retirement,  death_closure,  redundancy_selection,  employment_decision,  transfer,  };

  /// Effective-from date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Competent-authority rule values as a JSON object
  @BuiltValueField(wireName: r'rules')
  BuiltMap<String, JsonObject?> get rules;

  CreateEmploymentPolicyDto._();

  factory CreateEmploymentPolicyDto([
    void updates(CreateEmploymentPolicyDtoBuilder b),
  ]) = _$CreateEmploymentPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEmploymentPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEmploymentPolicyDto> get serializer =>
      _$CreateEmploymentPolicyDtoSerializer();
}

class _$CreateEmploymentPolicyDtoSerializer
    implements PrimitiveSerializer<CreateEmploymentPolicyDto> {
  @override
  final Iterable<Type> types = const [
    CreateEmploymentPolicyDto,
    _$CreateEmploymentPolicyDto,
  ];

  @override
  final String wireName = r'CreateEmploymentPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEmploymentPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'policy_kind';
    yield serializers.serialize(
      object.policyKind,
      specifiedType: const FullType(CreateEmploymentPolicyDtoPolicyKindEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'rules';
    yield serializers.serialize(
      object.rules,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEmploymentPolicyDto object, {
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
    required CreateEmploymentPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'policy_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateEmploymentPolicyDtoPolicyKindEnum,
                    ),
                  )
                  as CreateEmploymentPolicyDtoPolicyKindEnum;
          result.policyKind = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'rules':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.rules.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEmploymentPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEmploymentPolicyDtoBuilder();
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

class CreateEmploymentPolicyDtoPolicyKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'resignation')
  static const CreateEmploymentPolicyDtoPolicyKindEnum resignation =
      _$createEmploymentPolicyDtoPolicyKindEnum_resignation;
  @BuiltValueEnumConst(wireName: r'contract_end')
  static const CreateEmploymentPolicyDtoPolicyKindEnum contractEnd =
      _$createEmploymentPolicyDtoPolicyKindEnum_contractEnd;
  @BuiltValueEnumConst(wireName: r'retirement')
  static const CreateEmploymentPolicyDtoPolicyKindEnum retirement =
      _$createEmploymentPolicyDtoPolicyKindEnum_retirement;
  @BuiltValueEnumConst(wireName: r'death_closure')
  static const CreateEmploymentPolicyDtoPolicyKindEnum deathClosure =
      _$createEmploymentPolicyDtoPolicyKindEnum_deathClosure;
  @BuiltValueEnumConst(wireName: r'redundancy_selection')
  static const CreateEmploymentPolicyDtoPolicyKindEnum redundancySelection =
      _$createEmploymentPolicyDtoPolicyKindEnum_redundancySelection;
  @BuiltValueEnumConst(wireName: r'employment_decision')
  static const CreateEmploymentPolicyDtoPolicyKindEnum employmentDecision =
      _$createEmploymentPolicyDtoPolicyKindEnum_employmentDecision;
  @BuiltValueEnumConst(wireName: r'transfer')
  static const CreateEmploymentPolicyDtoPolicyKindEnum transfer =
      _$createEmploymentPolicyDtoPolicyKindEnum_transfer;

  static Serializer<CreateEmploymentPolicyDtoPolicyKindEnum> get serializer =>
      _$createEmploymentPolicyDtoPolicyKindEnumSerializer;

  const CreateEmploymentPolicyDtoPolicyKindEnum._(String name) : super(name);

  static BuiltSet<CreateEmploymentPolicyDtoPolicyKindEnum> get values =>
      _$createEmploymentPolicyDtoPolicyKindEnumValues;
  static CreateEmploymentPolicyDtoPolicyKindEnum valueOf(String name) =>
      _$createEmploymentPolicyDtoPolicyKindEnumValueOf(name);
}
