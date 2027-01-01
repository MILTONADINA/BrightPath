//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_retention_rule_dto.g.dart';

/// DraftRetentionRuleDto
///
/// Properties:
/// * [periodDays] - The retention period in whole days; the form presets 7.
/// * [lawfulBasis]
/// * [basisReason] - The short reason for the basis.
/// * [intentId]
@BuiltValue()
abstract class DraftRetentionRuleDto
    implements Built<DraftRetentionRuleDto, DraftRetentionRuleDtoBuilder> {
  /// The retention period in whole days; the form presets 7.
  @BuiltValueField(wireName: r'period_days')
  num get periodDays;

  @BuiltValueField(wireName: r'lawful_basis')
  DraftRetentionRuleDtoLawfulBasisEnum get lawfulBasis;
  // enum lawfulBasisEnum {  LEGAL_OBLIGATION,  LEGITIMATE_INTEREST,  CONSENT,  PUBLIC_INTEREST,  };

  /// The short reason for the basis.
  @BuiltValueField(wireName: r'basis_reason')
  String get basisReason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DraftRetentionRuleDto._();

  factory DraftRetentionRuleDto(
      [void updates(DraftRetentionRuleDtoBuilder b)]) = _$DraftRetentionRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftRetentionRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftRetentionRuleDto> get serializer =>
      _$DraftRetentionRuleDtoSerializer();
}

class _$DraftRetentionRuleDtoSerializer
    implements PrimitiveSerializer<DraftRetentionRuleDto> {
  @override
  final Iterable<Type> types = const [
    DraftRetentionRuleDto,
    _$DraftRetentionRuleDto
  ];

  @override
  final String wireName = r'DraftRetentionRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftRetentionRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'period_days';
    yield serializers.serialize(
      object.periodDays,
      specifiedType: const FullType(num),
    );
    yield r'lawful_basis';
    yield serializers.serialize(
      object.lawfulBasis,
      specifiedType: const FullType(DraftRetentionRuleDtoLawfulBasisEnum),
    );
    yield r'basis_reason';
    yield serializers.serialize(
      object.basisReason,
      specifiedType: const FullType(String),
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
    DraftRetentionRuleDto object, {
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
    required DraftRetentionRuleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'period_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.periodDays = valueDes;
          break;
        case r'lawful_basis':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DraftRetentionRuleDtoLawfulBasisEnum),
          ) as DraftRetentionRuleDtoLawfulBasisEnum;
          result.lawfulBasis = valueDes;
          break;
        case r'basis_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.basisReason = valueDes;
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
  DraftRetentionRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftRetentionRuleDtoBuilder();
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

class DraftRetentionRuleDtoLawfulBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LEGAL_OBLIGATION')
  static const DraftRetentionRuleDtoLawfulBasisEnum LEGAL_OBLIGATION =
      _$draftRetentionRuleDtoLawfulBasisEnum_LEGAL_OBLIGATION;
  @BuiltValueEnumConst(wireName: r'LEGITIMATE_INTEREST')
  static const DraftRetentionRuleDtoLawfulBasisEnum LEGITIMATE_INTEREST =
      _$draftRetentionRuleDtoLawfulBasisEnum_LEGITIMATE_INTEREST;
  @BuiltValueEnumConst(wireName: r'CONSENT')
  static const DraftRetentionRuleDtoLawfulBasisEnum CONSENT =
      _$draftRetentionRuleDtoLawfulBasisEnum_CONSENT;
  @BuiltValueEnumConst(wireName: r'PUBLIC_INTEREST')
  static const DraftRetentionRuleDtoLawfulBasisEnum PUBLIC_INTEREST =
      _$draftRetentionRuleDtoLawfulBasisEnum_PUBLIC_INTEREST;

  static Serializer<DraftRetentionRuleDtoLawfulBasisEnum> get serializer =>
      _$draftRetentionRuleDtoLawfulBasisEnumSerializer;

  const DraftRetentionRuleDtoLawfulBasisEnum._(String name) : super(name);

  static BuiltSet<DraftRetentionRuleDtoLawfulBasisEnum> get values =>
      _$draftRetentionRuleDtoLawfulBasisEnumValues;
  static DraftRetentionRuleDtoLawfulBasisEnum valueOf(String name) =>
      _$draftRetentionRuleDtoLawfulBasisEnumValueOf(name);
}
