//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_referral_disclosure_dto.g.dart';

/// FinanceAdjustmentsReferralDisclosureDto
///
/// Properties:
/// * [referralId]
/// * [purpose]
/// * [studentId] - The referred learner
/// * [createdAt]
@BuiltValue()
abstract class FinanceAdjustmentsReferralDisclosureDto
    implements
        Built<
          FinanceAdjustmentsReferralDisclosureDto,
          FinanceAdjustmentsReferralDisclosureDtoBuilder
        > {
  @BuiltValueField(wireName: r'referral_id')
  String get referralId;

  @BuiltValueField(wireName: r'purpose')
  FinanceAdjustmentsReferralDisclosureDtoPurposeEnum get purpose;
  // enum purposeEnum {  support,  aid,  };

  /// The referred learner
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  FinanceAdjustmentsReferralDisclosureDto._();

  factory FinanceAdjustmentsReferralDisclosureDto([
    void updates(FinanceAdjustmentsReferralDisclosureDtoBuilder b),
  ]) = _$FinanceAdjustmentsReferralDisclosureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsReferralDisclosureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsReferralDisclosureDto> get serializer =>
      _$FinanceAdjustmentsReferralDisclosureDtoSerializer();
}

class _$FinanceAdjustmentsReferralDisclosureDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsReferralDisclosureDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsReferralDisclosureDto,
    _$FinanceAdjustmentsReferralDisclosureDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsReferralDisclosureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsReferralDisclosureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'referral_id';
    yield serializers.serialize(
      object.referralId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        FinanceAdjustmentsReferralDisclosureDtoPurposeEnum,
      ),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsReferralDisclosureDto object, {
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
    required FinanceAdjustmentsReferralDisclosureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'referral_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.referralId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsReferralDisclosureDtoPurposeEnum,
                    ),
                  )
                  as FinanceAdjustmentsReferralDisclosureDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsReferralDisclosureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsReferralDisclosureDtoBuilder();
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

class FinanceAdjustmentsReferralDisclosureDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'support')
  static const FinanceAdjustmentsReferralDisclosureDtoPurposeEnum support =
      _$financeAdjustmentsReferralDisclosureDtoPurposeEnum_support;
  @BuiltValueEnumConst(wireName: r'aid')
  static const FinanceAdjustmentsReferralDisclosureDtoPurposeEnum aid =
      _$financeAdjustmentsReferralDisclosureDtoPurposeEnum_aid;

  static Serializer<FinanceAdjustmentsReferralDisclosureDtoPurposeEnum>
  get serializer =>
      _$financeAdjustmentsReferralDisclosureDtoPurposeEnumSerializer;

  const FinanceAdjustmentsReferralDisclosureDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsReferralDisclosureDtoPurposeEnum>
  get values => _$financeAdjustmentsReferralDisclosureDtoPurposeEnumValues;
  static FinanceAdjustmentsReferralDisclosureDtoPurposeEnum valueOf(
    String name,
  ) => _$financeAdjustmentsReferralDisclosureDtoPurposeEnumValueOf(name);
}
