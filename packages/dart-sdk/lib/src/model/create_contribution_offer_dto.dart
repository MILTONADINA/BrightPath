//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_contribution_offer_dto.g.dart';

/// CreateContributionOfferDto
///
/// Properties:
/// * [family] - Contribution family (finance is never offered)
/// * [relationshipVersionId] - Current principal-to-alumnus relationship version
/// * [inKindAggregateId] - In-kind aggregate reference (family = in_kind)
/// * [engagementAggregateId] - Engagement aggregate reference (family = engagement)
/// * [financeSettlementId] - Finance settlement reference (refused: finance is not offered)
/// * [intentId] - Client intent identifier for idempotent replay
/// * [description] - Description of the offer
@BuiltValue()
abstract class CreateContributionOfferDto
    implements
        Built<CreateContributionOfferDto, CreateContributionOfferDtoBuilder> {
  /// Contribution family (finance is never offered)
  @BuiltValueField(wireName: r'family')
  CreateContributionOfferDtoFamilyEnum get family;
  // enum familyEnum {  in_kind,  engagement,  };

  /// Current principal-to-alumnus relationship version
  @BuiltValueField(wireName: r'relationship_version_id')
  String get relationshipVersionId;

  /// In-kind aggregate reference (family = in_kind)
  @BuiltValueField(wireName: r'in_kind_aggregate_id')
  String? get inKindAggregateId;

  /// Engagement aggregate reference (family = engagement)
  @BuiltValueField(wireName: r'engagement_aggregate_id')
  String? get engagementAggregateId;

  /// Finance settlement reference (refused: finance is not offered)
  @BuiltValueField(wireName: r'finance_settlement_id')
  String? get financeSettlementId;

  /// Client intent identifier for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Description of the offer
  @BuiltValueField(wireName: r'description')
  String get description;

  CreateContributionOfferDto._();

  factory CreateContributionOfferDto([
    void updates(CreateContributionOfferDtoBuilder b),
  ]) = _$CreateContributionOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateContributionOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateContributionOfferDto> get serializer =>
      _$CreateContributionOfferDtoSerializer();
}

class _$CreateContributionOfferDtoSerializer
    implements PrimitiveSerializer<CreateContributionOfferDto> {
  @override
  final Iterable<Type> types = const [
    CreateContributionOfferDto,
    _$CreateContributionOfferDto,
  ];

  @override
  final String wireName = r'CreateContributionOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateContributionOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(CreateContributionOfferDtoFamilyEnum),
    );
    yield r'relationship_version_id';
    yield serializers.serialize(
      object.relationshipVersionId,
      specifiedType: const FullType(String),
    );
    if (object.inKindAggregateId != null) {
      yield r'in_kind_aggregate_id';
      yield serializers.serialize(
        object.inKindAggregateId,
        specifiedType: const FullType(String),
      );
    }
    if (object.engagementAggregateId != null) {
      yield r'engagement_aggregate_id';
      yield serializers.serialize(
        object.engagementAggregateId,
        specifiedType: const FullType(String),
      );
    }
    if (object.financeSettlementId != null) {
      yield r'finance_settlement_id';
      yield serializers.serialize(
        object.financeSettlementId,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateContributionOfferDto object, {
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
    required CreateContributionOfferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'family':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateContributionOfferDtoFamilyEnum,
                    ),
                  )
                  as CreateContributionOfferDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'relationship_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relationshipVersionId = valueDes;
          break;
        case r'in_kind_aggregate_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inKindAggregateId = valueDes;
          break;
        case r'engagement_aggregate_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.engagementAggregateId = valueDes;
          break;
        case r'finance_settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.financeSettlementId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateContributionOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateContributionOfferDtoBuilder();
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

class CreateContributionOfferDtoFamilyEnum extends EnumClass {
  /// Contribution family (finance is never offered)
  @BuiltValueEnumConst(wireName: r'in_kind')
  static const CreateContributionOfferDtoFamilyEnum inKind =
      _$createContributionOfferDtoFamilyEnum_inKind;

  /// Contribution family (finance is never offered)
  @BuiltValueEnumConst(wireName: r'engagement')
  static const CreateContributionOfferDtoFamilyEnum engagement =
      _$createContributionOfferDtoFamilyEnum_engagement;

  static Serializer<CreateContributionOfferDtoFamilyEnum> get serializer =>
      _$createContributionOfferDtoFamilyEnumSerializer;

  const CreateContributionOfferDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<CreateContributionOfferDtoFamilyEnum> get values =>
      _$createContributionOfferDtoFamilyEnumValues;
  static CreateContributionOfferDtoFamilyEnum valueOf(String name) =>
      _$createContributionOfferDtoFamilyEnumValueOf(name);
}
