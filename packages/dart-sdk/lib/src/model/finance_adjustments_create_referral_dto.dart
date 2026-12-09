//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_create_referral_dto.g.dart';

/// FinanceAdjustmentsCreateReferralDto
///
/// Properties:
/// * [intentId]
/// * [purpose]
/// * [recipientId] - The one actor who may read the minimum referral fields
@BuiltValue()
abstract class FinanceAdjustmentsCreateReferralDto
    implements
        Built<
          FinanceAdjustmentsCreateReferralDto,
          FinanceAdjustmentsCreateReferralDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  FinanceAdjustmentsCreateReferralDtoPurposeEnum get purpose;
  // enum purposeEnum {  support,  aid,  };

  /// The one actor who may read the minimum referral fields
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  FinanceAdjustmentsCreateReferralDto._();

  factory FinanceAdjustmentsCreateReferralDto([
    void updates(FinanceAdjustmentsCreateReferralDtoBuilder b),
  ]) = _$FinanceAdjustmentsCreateReferralDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsCreateReferralDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsCreateReferralDto> get serializer =>
      _$FinanceAdjustmentsCreateReferralDtoSerializer();
}

class _$FinanceAdjustmentsCreateReferralDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsCreateReferralDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsCreateReferralDto,
    _$FinanceAdjustmentsCreateReferralDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsCreateReferralDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsCreateReferralDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        FinanceAdjustmentsCreateReferralDtoPurposeEnum,
      ),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsCreateReferralDto object, {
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
    required FinanceAdjustmentsCreateReferralDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsCreateReferralDtoPurposeEnum,
                    ),
                  )
                  as FinanceAdjustmentsCreateReferralDtoPurposeEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsCreateReferralDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsCreateReferralDtoBuilder();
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

class FinanceAdjustmentsCreateReferralDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'support')
  static const FinanceAdjustmentsCreateReferralDtoPurposeEnum support =
      _$financeAdjustmentsCreateReferralDtoPurposeEnum_support;
  @BuiltValueEnumConst(wireName: r'aid')
  static const FinanceAdjustmentsCreateReferralDtoPurposeEnum aid =
      _$financeAdjustmentsCreateReferralDtoPurposeEnum_aid;

  static Serializer<FinanceAdjustmentsCreateReferralDtoPurposeEnum>
  get serializer => _$financeAdjustmentsCreateReferralDtoPurposeEnumSerializer;

  const FinanceAdjustmentsCreateReferralDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsCreateReferralDtoPurposeEnum> get values =>
      _$financeAdjustmentsCreateReferralDtoPurposeEnumValues;
  static FinanceAdjustmentsCreateReferralDtoPurposeEnum valueOf(String name) =>
      _$financeAdjustmentsCreateReferralDtoPurposeEnumValueOf(name);
}
