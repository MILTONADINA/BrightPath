//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_registration_fee_obligation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_fee_outcome_dto.g.dart';

/// TertiaryRegistrationFeeOutcomeDto
///
/// Properties:
/// * [decision]
/// * [obligations]
@BuiltValue()
abstract class TertiaryRegistrationFeeOutcomeDto
    implements
        Built<
          TertiaryRegistrationFeeOutcomeDto,
          TertiaryRegistrationFeeOutcomeDtoBuilder
        > {
  @BuiltValueField(wireName: r'decision')
  TertiaryRegistrationFeeOutcomeDtoDecisionEnum get decision;
  // enum decisionEnum {  no_approved_fee_policy,  not_required,  obligation_recorded,  };

  @BuiltValueField(wireName: r'obligations')
  BuiltList<TertiaryRegistrationFeeObligationDto> get obligations;

  TertiaryRegistrationFeeOutcomeDto._();

  factory TertiaryRegistrationFeeOutcomeDto([
    void updates(TertiaryRegistrationFeeOutcomeDtoBuilder b),
  ]) = _$TertiaryRegistrationFeeOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationFeeOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationFeeOutcomeDto> get serializer =>
      _$TertiaryRegistrationFeeOutcomeDtoSerializer();
}

class _$TertiaryRegistrationFeeOutcomeDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationFeeOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationFeeOutcomeDto,
    _$TertiaryRegistrationFeeOutcomeDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationFeeOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationFeeOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        TertiaryRegistrationFeeOutcomeDtoDecisionEnum,
      ),
    );
    yield r'obligations';
    yield serializers.serialize(
      object.obligations,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryRegistrationFeeObligationDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationFeeOutcomeDto object, {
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
    required TertiaryRegistrationFeeOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationFeeOutcomeDtoDecisionEnum,
                    ),
                  )
                  as TertiaryRegistrationFeeOutcomeDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'obligations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryRegistrationFeeObligationDto),
                    ]),
                  )
                  as BuiltList<TertiaryRegistrationFeeObligationDto>;
          result.obligations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationFeeOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationFeeOutcomeDtoBuilder();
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

class TertiaryRegistrationFeeOutcomeDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'no_approved_fee_policy')
  static const TertiaryRegistrationFeeOutcomeDtoDecisionEnum
  noApprovedFeePolicy =
      _$tertiaryRegistrationFeeOutcomeDtoDecisionEnum_noApprovedFeePolicy;
  @BuiltValueEnumConst(wireName: r'not_required')
  static const TertiaryRegistrationFeeOutcomeDtoDecisionEnum notRequired =
      _$tertiaryRegistrationFeeOutcomeDtoDecisionEnum_notRequired;
  @BuiltValueEnumConst(wireName: r'obligation_recorded')
  static const TertiaryRegistrationFeeOutcomeDtoDecisionEnum
  obligationRecorded =
      _$tertiaryRegistrationFeeOutcomeDtoDecisionEnum_obligationRecorded;

  static Serializer<TertiaryRegistrationFeeOutcomeDtoDecisionEnum>
  get serializer => _$tertiaryRegistrationFeeOutcomeDtoDecisionEnumSerializer;

  const TertiaryRegistrationFeeOutcomeDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationFeeOutcomeDtoDecisionEnum> get values =>
      _$tertiaryRegistrationFeeOutcomeDtoDecisionEnumValues;
  static TertiaryRegistrationFeeOutcomeDtoDecisionEnum valueOf(String name) =>
      _$tertiaryRegistrationFeeOutcomeDtoDecisionEnumValueOf(name);
}
