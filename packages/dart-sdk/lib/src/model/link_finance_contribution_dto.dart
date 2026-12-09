//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'link_finance_contribution_dto.g.dart';

/// LinkFinanceContributionDto
///
/// Properties:
/// * [alumniId] - Alumnus the contribution belongs to
/// * [relationshipVersionId] - Current principal-to-alumnus relationship version
/// * [financeSettlementId] - Exact finance settlement reference (the only money source)
/// * [restrictedAllocationId] - Restricted-purpose allocation the claim cites; must reconcile to the same currency
/// * [mandateId] - Recurring mandate the claim cites; must reconcile to the same currency
/// * [correctionId] - Correction or refund the claim cites; must reconcile to the same currency
/// * [currency] - Currency the claim reports; must equal the settlement currency
/// * [intentId] - Client intent identifier for idempotent replay
@BuiltValue()
abstract class LinkFinanceContributionDto
    implements
        Built<LinkFinanceContributionDto, LinkFinanceContributionDtoBuilder> {
  /// Alumnus the contribution belongs to
  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  /// Current principal-to-alumnus relationship version
  @BuiltValueField(wireName: r'relationship_version_id')
  String get relationshipVersionId;

  /// Exact finance settlement reference (the only money source)
  @BuiltValueField(wireName: r'finance_settlement_id')
  String get financeSettlementId;

  /// Restricted-purpose allocation the claim cites; must reconcile to the same currency
  @BuiltValueField(wireName: r'restricted_allocation_id')
  String? get restrictedAllocationId;

  /// Recurring mandate the claim cites; must reconcile to the same currency
  @BuiltValueField(wireName: r'mandate_id')
  String? get mandateId;

  /// Correction or refund the claim cites; must reconcile to the same currency
  @BuiltValueField(wireName: r'correction_id')
  String? get correctionId;

  /// Currency the claim reports; must equal the settlement currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Client intent identifier for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LinkFinanceContributionDto._();

  factory LinkFinanceContributionDto([
    void updates(LinkFinanceContributionDtoBuilder b),
  ]) = _$LinkFinanceContributionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LinkFinanceContributionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LinkFinanceContributionDto> get serializer =>
      _$LinkFinanceContributionDtoSerializer();
}

class _$LinkFinanceContributionDtoSerializer
    implements PrimitiveSerializer<LinkFinanceContributionDto> {
  @override
  final Iterable<Type> types = const [
    LinkFinanceContributionDto,
    _$LinkFinanceContributionDto,
  ];

  @override
  final String wireName = r'LinkFinanceContributionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LinkFinanceContributionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'relationship_version_id';
    yield serializers.serialize(
      object.relationshipVersionId,
      specifiedType: const FullType(String),
    );
    yield r'finance_settlement_id';
    yield serializers.serialize(
      object.financeSettlementId,
      specifiedType: const FullType(String),
    );
    if (object.restrictedAllocationId != null) {
      yield r'restricted_allocation_id';
      yield serializers.serialize(
        object.restrictedAllocationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.mandateId != null) {
      yield r'mandate_id';
      yield serializers.serialize(
        object.mandateId,
        specifiedType: const FullType(String),
      );
    }
    if (object.correctionId != null) {
      yield r'correction_id';
      yield serializers.serialize(
        object.correctionId,
        specifiedType: const FullType(String),
      );
    }
    yield r'currency';
    yield serializers.serialize(
      object.currency,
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
    LinkFinanceContributionDto object, {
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
    required LinkFinanceContributionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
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
        case r'finance_settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.financeSettlementId = valueDes;
          break;
        case r'restricted_allocation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restrictedAllocationId = valueDes;
          break;
        case r'mandate_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mandateId = valueDes;
          break;
        case r'correction_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionId = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LinkFinanceContributionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LinkFinanceContributionDtoBuilder();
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
