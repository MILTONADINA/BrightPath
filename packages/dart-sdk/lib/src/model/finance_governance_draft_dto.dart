//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_governance_draft_dto.g.dart';

/// FinanceGovernanceDraftDto
///
/// Properties:
/// * [organizationId]
/// * [family]
/// * [subjectRef]
/// * [content] - School-authored fields; unknown fields are refused
/// * [intentId]
@BuiltValue()
abstract class FinanceGovernanceDraftDto
    implements
        Built<FinanceGovernanceDraftDto, FinanceGovernanceDraftDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'family')
  FinanceGovernanceDraftDtoFamilyEnum get family;
  // enum familyEnum {  FUND_POLICY,  PROVIDER_POLICY,  FUND,  PROVIDER,  };

  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  /// School-authored fields; unknown fields are refused
  @BuiltValueField(wireName: r'content')
  BuiltMap<String, JsonObject?> get content;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  FinanceGovernanceDraftDto._();

  factory FinanceGovernanceDraftDto(
          [void updates(FinanceGovernanceDraftDtoBuilder b)]) =
      _$FinanceGovernanceDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceGovernanceDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceGovernanceDraftDto> get serializer =>
      _$FinanceGovernanceDraftDtoSerializer();
}

class _$FinanceGovernanceDraftDtoSerializer
    implements PrimitiveSerializer<FinanceGovernanceDraftDto> {
  @override
  final Iterable<Type> types = const [
    FinanceGovernanceDraftDto,
    _$FinanceGovernanceDraftDto
  ];

  @override
  final String wireName = r'FinanceGovernanceDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceGovernanceDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(FinanceGovernanceDraftDtoFamilyEnum),
    );
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceGovernanceDraftDto object, {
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
    required FinanceGovernanceDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FinanceGovernanceDraftDtoFamilyEnum),
          ) as FinanceGovernanceDraftDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'subject_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectRef = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.content.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceGovernanceDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceGovernanceDraftDtoBuilder();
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

class FinanceGovernanceDraftDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FUND_POLICY')
  static const FinanceGovernanceDraftDtoFamilyEnum FUND_POLICY =
      _$financeGovernanceDraftDtoFamilyEnum_FUND_POLICY;
  @BuiltValueEnumConst(wireName: r'PROVIDER_POLICY')
  static const FinanceGovernanceDraftDtoFamilyEnum PROVIDER_POLICY =
      _$financeGovernanceDraftDtoFamilyEnum_PROVIDER_POLICY;
  @BuiltValueEnumConst(wireName: r'FUND')
  static const FinanceGovernanceDraftDtoFamilyEnum FUND =
      _$financeGovernanceDraftDtoFamilyEnum_FUND;
  @BuiltValueEnumConst(wireName: r'PROVIDER')
  static const FinanceGovernanceDraftDtoFamilyEnum PROVIDER =
      _$financeGovernanceDraftDtoFamilyEnum_PROVIDER;

  static Serializer<FinanceGovernanceDraftDtoFamilyEnum> get serializer =>
      _$financeGovernanceDraftDtoFamilyEnumSerializer;

  const FinanceGovernanceDraftDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<FinanceGovernanceDraftDtoFamilyEnum> get values =>
      _$financeGovernanceDraftDtoFamilyEnumValues;
  static FinanceGovernanceDraftDtoFamilyEnum valueOf(String name) =>
      _$financeGovernanceDraftDtoFamilyEnumValueOf(name);
}
