//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recruitment_offer_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_offer_intent_outcome_dto.g.dart';

/// RecruitmentOfferIntentOutcomeDto
///
/// Properties:
/// * [intentId]
/// * [operation]
/// * [offer]
@BuiltValue()
abstract class RecruitmentOfferIntentOutcomeDto
    implements
        Built<
          RecruitmentOfferIntentOutcomeDto,
          RecruitmentOfferIntentOutcomeDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'operation')
  RecruitmentOfferIntentOutcomeDtoOperationEnum get operation;
  // enum operationEnum {  offer.issue,  offer.accept,  offer.reject,  offer.withdraw,  conversion.complete,  conversion.abandon,  };

  @BuiltValueField(wireName: r'offer')
  RecruitmentOfferViewDto get offer;

  RecruitmentOfferIntentOutcomeDto._();

  factory RecruitmentOfferIntentOutcomeDto([
    void updates(RecruitmentOfferIntentOutcomeDtoBuilder b),
  ]) = _$RecruitmentOfferIntentOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentOfferIntentOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentOfferIntentOutcomeDto> get serializer =>
      _$RecruitmentOfferIntentOutcomeDtoSerializer();
}

class _$RecruitmentOfferIntentOutcomeDtoSerializer
    implements PrimitiveSerializer<RecruitmentOfferIntentOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentOfferIntentOutcomeDto,
    _$RecruitmentOfferIntentOutcomeDto,
  ];

  @override
  final String wireName = r'RecruitmentOfferIntentOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentOfferIntentOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(
        RecruitmentOfferIntentOutcomeDtoOperationEnum,
      ),
    );
    yield r'offer';
    yield serializers.serialize(
      object.offer,
      specifiedType: const FullType(RecruitmentOfferViewDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentOfferIntentOutcomeDto object, {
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
    required RecruitmentOfferIntentOutcomeDtoBuilder result,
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
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentOfferIntentOutcomeDtoOperationEnum,
                    ),
                  )
                  as RecruitmentOfferIntentOutcomeDtoOperationEnum;
          result.operation = valueDes;
          break;
        case r'offer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RecruitmentOfferViewDto),
                  )
                  as RecruitmentOfferViewDto;
          result.offer.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentOfferIntentOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentOfferIntentOutcomeDtoBuilder();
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

class RecruitmentOfferIntentOutcomeDtoOperationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'offer.issue')
  static const RecruitmentOfferIntentOutcomeDtoOperationEnum offerPeriodIssue =
      _$recruitmentOfferIntentOutcomeDtoOperationEnum_offerPeriodIssue;
  @BuiltValueEnumConst(wireName: r'offer.accept')
  static const RecruitmentOfferIntentOutcomeDtoOperationEnum offerPeriodAccept =
      _$recruitmentOfferIntentOutcomeDtoOperationEnum_offerPeriodAccept;
  @BuiltValueEnumConst(wireName: r'offer.reject')
  static const RecruitmentOfferIntentOutcomeDtoOperationEnum offerPeriodReject =
      _$recruitmentOfferIntentOutcomeDtoOperationEnum_offerPeriodReject;
  @BuiltValueEnumConst(wireName: r'offer.withdraw')
  static const RecruitmentOfferIntentOutcomeDtoOperationEnum
  offerPeriodWithdraw =
      _$recruitmentOfferIntentOutcomeDtoOperationEnum_offerPeriodWithdraw;
  @BuiltValueEnumConst(wireName: r'conversion.complete')
  static const RecruitmentOfferIntentOutcomeDtoOperationEnum
  conversionPeriodComplete =
      _$recruitmentOfferIntentOutcomeDtoOperationEnum_conversionPeriodComplete;
  @BuiltValueEnumConst(wireName: r'conversion.abandon')
  static const RecruitmentOfferIntentOutcomeDtoOperationEnum
  conversionPeriodAbandon =
      _$recruitmentOfferIntentOutcomeDtoOperationEnum_conversionPeriodAbandon;

  static Serializer<RecruitmentOfferIntentOutcomeDtoOperationEnum>
  get serializer => _$recruitmentOfferIntentOutcomeDtoOperationEnumSerializer;

  const RecruitmentOfferIntentOutcomeDtoOperationEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentOfferIntentOutcomeDtoOperationEnum> get values =>
      _$recruitmentOfferIntentOutcomeDtoOperationEnumValues;
  static RecruitmentOfferIntentOutcomeDtoOperationEnum valueOf(String name) =>
      _$recruitmentOfferIntentOutcomeDtoOperationEnumValueOf(name);
}
