//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_offer_response_dto.g.dart';

/// AlumniContributionOfferResponseDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [settled]
/// * [custody]
/// * [completed]
/// * [monetaryAmount]
/// * [taxTreatment]
@BuiltValue()
abstract class AlumniContributionOfferResponseDto
    implements
        Built<
          AlumniContributionOfferResponseDto,
          AlumniContributionOfferResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  AlumniContributionOfferResponseDtoStateEnum get state;
  // enum stateEnum {  OFFERED,  };

  @BuiltValueField(wireName: r'settled')
  bool get settled;

  @BuiltValueField(wireName: r'custody')
  bool get custody;

  @BuiltValueField(wireName: r'completed')
  bool get completed;

  @BuiltValueField(wireName: r'monetary_amount')
  AlumniContributionOfferResponseDtoMonetaryAmountEnum? get monetaryAmount;
  // enum monetaryAmountEnum {  ,  };

  @BuiltValueField(wireName: r'tax_treatment')
  AlumniContributionOfferResponseDtoTaxTreatmentEnum get taxTreatment;
  // enum taxTreatmentEnum {  not_determined,  };

  AlumniContributionOfferResponseDto._();

  factory AlumniContributionOfferResponseDto([
    void updates(AlumniContributionOfferResponseDtoBuilder b),
  ]) = _$AlumniContributionOfferResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionOfferResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionOfferResponseDto> get serializer =>
      _$AlumniContributionOfferResponseDtoSerializer();
}

class _$AlumniContributionOfferResponseDtoSerializer
    implements PrimitiveSerializer<AlumniContributionOfferResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionOfferResponseDto,
    _$AlumniContributionOfferResponseDto,
  ];

  @override
  final String wireName = r'AlumniContributionOfferResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionOfferResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniContributionOfferResponseDtoStateEnum,
      ),
    );
    yield r'settled';
    yield serializers.serialize(
      object.settled,
      specifiedType: const FullType(bool),
    );
    yield r'custody';
    yield serializers.serialize(
      object.custody,
      specifiedType: const FullType(bool),
    );
    yield r'completed';
    yield serializers.serialize(
      object.completed,
      specifiedType: const FullType(bool),
    );
    yield r'monetary_amount';
    yield object.monetaryAmount == null
        ? null
        : serializers.serialize(
            object.monetaryAmount,
            specifiedType: const FullType.nullable(
              AlumniContributionOfferResponseDtoMonetaryAmountEnum,
            ),
          );
    yield r'tax_treatment';
    yield serializers.serialize(
      object.taxTreatment,
      specifiedType: const FullType(
        AlumniContributionOfferResponseDtoTaxTreatmentEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionOfferResponseDto object, {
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
    required AlumniContributionOfferResponseDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionOfferResponseDtoStateEnum,
                    ),
                  )
                  as AlumniContributionOfferResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.settled = valueDes;
          break;
        case r'custody':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.custody = valueDes;
          break;
        case r'completed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.completed = valueDes;
          break;
        case r'monetary_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionOfferResponseDtoMonetaryAmountEnum,
                    ),
                  )
                  as AlumniContributionOfferResponseDtoMonetaryAmountEnum?;
          if (valueDes == null) continue;
          result.monetaryAmount = valueDes;
          break;
        case r'tax_treatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionOfferResponseDtoTaxTreatmentEnum,
                    ),
                  )
                  as AlumniContributionOfferResponseDtoTaxTreatmentEnum;
          result.taxTreatment = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionOfferResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionOfferResponseDtoBuilder();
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

class AlumniContributionOfferResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OFFERED')
  static const AlumniContributionOfferResponseDtoStateEnum OFFERED =
      _$alumniContributionOfferResponseDtoStateEnum_OFFERED;

  static Serializer<AlumniContributionOfferResponseDtoStateEnum>
  get serializer => _$alumniContributionOfferResponseDtoStateEnumSerializer;

  const AlumniContributionOfferResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionOfferResponseDtoStateEnum> get values =>
      _$alumniContributionOfferResponseDtoStateEnumValues;
  static AlumniContributionOfferResponseDtoStateEnum valueOf(String name) =>
      _$alumniContributionOfferResponseDtoStateEnumValueOf(name);
}

class AlumniContributionOfferResponseDtoMonetaryAmountEnum extends EnumClass {
  static Serializer<AlumniContributionOfferResponseDtoMonetaryAmountEnum>
  get serializer =>
      _$alumniContributionOfferResponseDtoMonetaryAmountEnumSerializer;

  const AlumniContributionOfferResponseDtoMonetaryAmountEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionOfferResponseDtoMonetaryAmountEnum>
  get values => _$alumniContributionOfferResponseDtoMonetaryAmountEnumValues;
  static AlumniContributionOfferResponseDtoMonetaryAmountEnum valueOf(
    String name,
  ) => _$alumniContributionOfferResponseDtoMonetaryAmountEnumValueOf(name);
}

class AlumniContributionOfferResponseDtoTaxTreatmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'not_determined')
  static const AlumniContributionOfferResponseDtoTaxTreatmentEnum
  notDetermined =
      _$alumniContributionOfferResponseDtoTaxTreatmentEnum_notDetermined;

  static Serializer<AlumniContributionOfferResponseDtoTaxTreatmentEnum>
  get serializer =>
      _$alumniContributionOfferResponseDtoTaxTreatmentEnumSerializer;

  const AlumniContributionOfferResponseDtoTaxTreatmentEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionOfferResponseDtoTaxTreatmentEnum>
  get values => _$alumniContributionOfferResponseDtoTaxTreatmentEnumValues;
  static AlumniContributionOfferResponseDtoTaxTreatmentEnum valueOf(
    String name,
  ) => _$alumniContributionOfferResponseDtoTaxTreatmentEnumValueOf(name);
}
