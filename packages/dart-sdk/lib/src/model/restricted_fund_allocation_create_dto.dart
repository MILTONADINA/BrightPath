//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_allocation_create_dto.g.dart';

/// RestrictedFundAllocationCreateDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed allocation)
/// * [organizationId] - Leaf school (ADR-006)
/// * [settlementId] - Authentic settlement (manual payment) being allocated
/// * [contributionFamilyId] - Finance contribution family that references the settlement
/// * [fundId] - Approved restricted fund
/// * [fundVersion] - Fund version the approver saw (stale authority is denied)
/// * [purposeRef] - Restricted purpose reference the approver saw
/// * [currency] - ISO 4217 currency; must equal fund and settlement
/// * [amountMinor] - Exact positive amount in minor units
@BuiltValue()
abstract class RestrictedFundAllocationCreateDto
    implements
        Built<
          RestrictedFundAllocationCreateDto,
          RestrictedFundAllocationCreateDtoBuilder
        > {
  /// Logical mutation id (replay returns the committed allocation)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Authentic settlement (manual payment) being allocated
  @BuiltValueField(wireName: r'settlement_id')
  String get settlementId;

  /// Finance contribution family that references the settlement
  @BuiltValueField(wireName: r'contribution_family_id')
  String get contributionFamilyId;

  /// Approved restricted fund
  @BuiltValueField(wireName: r'fund_id')
  String get fundId;

  /// Fund version the approver saw (stale authority is denied)
  @BuiltValueField(wireName: r'fund_version')
  String get fundVersion;

  /// Restricted purpose reference the approver saw
  @BuiltValueField(wireName: r'purpose_ref')
  String get purposeRef;

  /// ISO 4217 currency; must equal fund and settlement
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact positive amount in minor units
  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  RestrictedFundAllocationCreateDto._();

  factory RestrictedFundAllocationCreateDto([
    void updates(RestrictedFundAllocationCreateDtoBuilder b),
  ]) = _$RestrictedFundAllocationCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundAllocationCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundAllocationCreateDto> get serializer =>
      _$RestrictedFundAllocationCreateDtoSerializer();
}

class _$RestrictedFundAllocationCreateDtoSerializer
    implements PrimitiveSerializer<RestrictedFundAllocationCreateDto> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundAllocationCreateDto,
    _$RestrictedFundAllocationCreateDto,
  ];

  @override
  final String wireName = r'RestrictedFundAllocationCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundAllocationCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'settlement_id';
    yield serializers.serialize(
      object.settlementId,
      specifiedType: const FullType(String),
    );
    yield r'contribution_family_id';
    yield serializers.serialize(
      object.contributionFamilyId,
      specifiedType: const FullType(String),
    );
    yield r'fund_id';
    yield serializers.serialize(
      object.fundId,
      specifiedType: const FullType(String),
    );
    yield r'fund_version';
    yield serializers.serialize(
      object.fundVersion,
      specifiedType: const FullType(String),
    );
    yield r'purpose_ref';
    yield serializers.serialize(
      object.purposeRef,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RestrictedFundAllocationCreateDto object, {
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
    required RestrictedFundAllocationCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settlementId = valueDes;
          break;
        case r'contribution_family_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contributionFamilyId = valueDes;
          break;
        case r'fund_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fundId = valueDes;
          break;
        case r'fund_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fundVersion = valueDes;
          break;
        case r'purpose_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeRef = valueDes;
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
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountMinor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RestrictedFundAllocationCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundAllocationCreateDtoBuilder();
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
