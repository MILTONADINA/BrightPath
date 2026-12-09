//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_referral_response_dto.g.dart';

/// FinanceAdjustmentsReferralResponseDto
///
/// Properties:
/// * [id]
/// * [agreementId]
/// * [purpose]
/// * [recipientId]
/// * [authorityCapability] - The capability that allowed the referral, server-derived
/// * [authorisedBy]
/// * [createdAt]
/// * [revokedAt]
/// * [replayed]
@BuiltValue()
abstract class FinanceAdjustmentsReferralResponseDto
    implements
        Built<
          FinanceAdjustmentsReferralResponseDto,
          FinanceAdjustmentsReferralResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'agreement_id')
  String get agreementId;

  @BuiltValueField(wireName: r'purpose')
  FinanceAdjustmentsReferralResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  support,  aid,  };

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  /// The capability that allowed the referral, server-derived
  @BuiltValueField(wireName: r'authority_capability')
  String get authorityCapability;

  @BuiltValueField(wireName: r'authorised_by')
  String get authorisedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  FinanceAdjustmentsReferralResponseDto._();

  factory FinanceAdjustmentsReferralResponseDto([
    void updates(FinanceAdjustmentsReferralResponseDtoBuilder b),
  ]) = _$FinanceAdjustmentsReferralResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsReferralResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsReferralResponseDto> get serializer =>
      _$FinanceAdjustmentsReferralResponseDtoSerializer();
}

class _$FinanceAdjustmentsReferralResponseDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsReferralResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsReferralResponseDto,
    _$FinanceAdjustmentsReferralResponseDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsReferralResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsReferralResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'agreement_id';
    yield serializers.serialize(
      object.agreementId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        FinanceAdjustmentsReferralResponseDtoPurposeEnum,
      ),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'authority_capability';
    yield serializers.serialize(
      object.authorityCapability,
      specifiedType: const FullType(String),
    );
    yield r'authorised_by';
    yield serializers.serialize(
      object.authorisedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsReferralResponseDto object, {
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
    required FinanceAdjustmentsReferralResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'agreement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.agreementId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsReferralResponseDtoPurposeEnum,
                    ),
                  )
                  as FinanceAdjustmentsReferralResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'authority_capability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityCapability = valueDes;
          break;
        case r'authorised_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorisedBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'revoked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsReferralResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsReferralResponseDtoBuilder();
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

class FinanceAdjustmentsReferralResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'support')
  static const FinanceAdjustmentsReferralResponseDtoPurposeEnum support =
      _$financeAdjustmentsReferralResponseDtoPurposeEnum_support;
  @BuiltValueEnumConst(wireName: r'aid')
  static const FinanceAdjustmentsReferralResponseDtoPurposeEnum aid =
      _$financeAdjustmentsReferralResponseDtoPurposeEnum_aid;

  static Serializer<FinanceAdjustmentsReferralResponseDtoPurposeEnum>
  get serializer =>
      _$financeAdjustmentsReferralResponseDtoPurposeEnumSerializer;

  const FinanceAdjustmentsReferralResponseDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsReferralResponseDtoPurposeEnum>
  get values => _$financeAdjustmentsReferralResponseDtoPurposeEnumValues;
  static FinanceAdjustmentsReferralResponseDtoPurposeEnum valueOf(
    String name,
  ) => _$financeAdjustmentsReferralResponseDtoPurposeEnumValueOf(name);
}
