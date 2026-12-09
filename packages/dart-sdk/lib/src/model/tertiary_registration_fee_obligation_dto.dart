//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_fee_obligation_dto.g.dart';

/// TertiaryRegistrationFeeObligationDto
///
/// Properties:
/// * [obligationId]
/// * [offeringId]
/// * [amount] - Exact Decimal amount as a string
/// * [currency] - ISO 4217 code; one currency per registration
/// * [status]
@BuiltValue()
abstract class TertiaryRegistrationFeeObligationDto
    implements
        Built<
          TertiaryRegistrationFeeObligationDto,
          TertiaryRegistrationFeeObligationDtoBuilder
        > {
  @BuiltValueField(wireName: r'obligation_id')
  String get obligationId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Exact Decimal amount as a string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// ISO 4217 code; one currency per registration
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  TertiaryRegistrationFeeObligationDtoStatusEnum get status;
  // enum statusEnum {  conditional,  };

  TertiaryRegistrationFeeObligationDto._();

  factory TertiaryRegistrationFeeObligationDto([
    void updates(TertiaryRegistrationFeeObligationDtoBuilder b),
  ]) = _$TertiaryRegistrationFeeObligationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationFeeObligationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationFeeObligationDto> get serializer =>
      _$TertiaryRegistrationFeeObligationDtoSerializer();
}

class _$TertiaryRegistrationFeeObligationDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationFeeObligationDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationFeeObligationDto,
    _$TertiaryRegistrationFeeObligationDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationFeeObligationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationFeeObligationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'obligation_id';
    yield serializers.serialize(
      object.obligationId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TertiaryRegistrationFeeObligationDtoStatusEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationFeeObligationDto object, {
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
    required TertiaryRegistrationFeeObligationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationFeeObligationDtoStatusEnum,
                    ),
                  )
                  as TertiaryRegistrationFeeObligationDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationFeeObligationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationFeeObligationDtoBuilder();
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

class TertiaryRegistrationFeeObligationDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'conditional')
  static const TertiaryRegistrationFeeObligationDtoStatusEnum conditional =
      _$tertiaryRegistrationFeeObligationDtoStatusEnum_conditional;

  static Serializer<TertiaryRegistrationFeeObligationDtoStatusEnum>
  get serializer => _$tertiaryRegistrationFeeObligationDtoStatusEnumSerializer;

  const TertiaryRegistrationFeeObligationDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationFeeObligationDtoStatusEnum> get values =>
      _$tertiaryRegistrationFeeObligationDtoStatusEnumValues;
  static TertiaryRegistrationFeeObligationDtoStatusEnum valueOf(String name) =>
      _$tertiaryRegistrationFeeObligationDtoStatusEnumValueOf(name);
}
