//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'signup_school_price_dto.g.dart';

/// SignupSchoolPriceDto
///
/// Properties:
/// * [region]
/// * [currency]
/// * [period]
/// * [unitMinor]
/// * [minimumMinor]
/// * [priceListVersionId]
/// * [regionMapVersionId]
@BuiltValue()
abstract class SignupSchoolPriceDto
    implements Built<SignupSchoolPriceDto, SignupSchoolPriceDtoBuilder> {
  @BuiltValueField(wireName: r'region')
  SignupSchoolPriceDtoRegionEnum get region;
  // enum regionEnum {  KENYA,  AFRICA,  WORLD,  };

  @BuiltValueField(wireName: r'currency')
  SignupSchoolPriceDtoCurrencyEnum get currency;
  // enum currencyEnum {  KES,  USD,  };

  @BuiltValueField(wireName: r'period')
  SignupSchoolPriceDtoPeriodEnum get period;
  // enum periodEnum {  term,  month,  };

  @BuiltValueField(wireName: r'unit_minor')
  String get unitMinor;

  @BuiltValueField(wireName: r'minimum_minor')
  String get minimumMinor;

  @BuiltValueField(wireName: r'price_list_version_id')
  String get priceListVersionId;

  @BuiltValueField(wireName: r'region_map_version_id')
  String get regionMapVersionId;

  SignupSchoolPriceDto._();

  factory SignupSchoolPriceDto([void updates(SignupSchoolPriceDtoBuilder b)]) =
      _$SignupSchoolPriceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SignupSchoolPriceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SignupSchoolPriceDto> get serializer =>
      _$SignupSchoolPriceDtoSerializer();
}

class _$SignupSchoolPriceDtoSerializer
    implements PrimitiveSerializer<SignupSchoolPriceDto> {
  @override
  final Iterable<Type> types = const [
    SignupSchoolPriceDto,
    _$SignupSchoolPriceDto
  ];

  @override
  final String wireName = r'SignupSchoolPriceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SignupSchoolPriceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'region';
    yield serializers.serialize(
      object.region,
      specifiedType: const FullType(SignupSchoolPriceDtoRegionEnum),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(SignupSchoolPriceDtoCurrencyEnum),
    );
    yield r'period';
    yield serializers.serialize(
      object.period,
      specifiedType: const FullType(SignupSchoolPriceDtoPeriodEnum),
    );
    yield r'unit_minor';
    yield serializers.serialize(
      object.unitMinor,
      specifiedType: const FullType(String),
    );
    yield r'minimum_minor';
    yield serializers.serialize(
      object.minimumMinor,
      specifiedType: const FullType(String),
    );
    yield r'price_list_version_id';
    yield serializers.serialize(
      object.priceListVersionId,
      specifiedType: const FullType(String),
    );
    yield r'region_map_version_id';
    yield serializers.serialize(
      object.regionMapVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SignupSchoolPriceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SignupSchoolPriceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'region':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SignupSchoolPriceDtoRegionEnum),
          ) as SignupSchoolPriceDtoRegionEnum;
          result.region = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SignupSchoolPriceDtoCurrencyEnum),
          ) as SignupSchoolPriceDtoCurrencyEnum;
          result.currency = valueDes;
          break;
        case r'period':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SignupSchoolPriceDtoPeriodEnum),
          ) as SignupSchoolPriceDtoPeriodEnum;
          result.period = valueDes;
          break;
        case r'unit_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unitMinor = valueDes;
          break;
        case r'minimum_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.minimumMinor = valueDes;
          break;
        case r'price_list_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.priceListVersionId = valueDes;
          break;
        case r'region_map_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.regionMapVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SignupSchoolPriceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SignupSchoolPriceDtoBuilder();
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

class SignupSchoolPriceDtoRegionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'KENYA')
  static const SignupSchoolPriceDtoRegionEnum KENYA =
      _$signupSchoolPriceDtoRegionEnum_KENYA;
  @BuiltValueEnumConst(wireName: r'AFRICA')
  static const SignupSchoolPriceDtoRegionEnum AFRICA =
      _$signupSchoolPriceDtoRegionEnum_AFRICA;
  @BuiltValueEnumConst(wireName: r'WORLD')
  static const SignupSchoolPriceDtoRegionEnum WORLD =
      _$signupSchoolPriceDtoRegionEnum_WORLD;

  static Serializer<SignupSchoolPriceDtoRegionEnum> get serializer =>
      _$signupSchoolPriceDtoRegionEnumSerializer;

  const SignupSchoolPriceDtoRegionEnum._(String name) : super(name);

  static BuiltSet<SignupSchoolPriceDtoRegionEnum> get values =>
      _$signupSchoolPriceDtoRegionEnumValues;
  static SignupSchoolPriceDtoRegionEnum valueOf(String name) =>
      _$signupSchoolPriceDtoRegionEnumValueOf(name);
}

class SignupSchoolPriceDtoCurrencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'KES')
  static const SignupSchoolPriceDtoCurrencyEnum KES =
      _$signupSchoolPriceDtoCurrencyEnum_KES;
  @BuiltValueEnumConst(wireName: r'USD')
  static const SignupSchoolPriceDtoCurrencyEnum USD =
      _$signupSchoolPriceDtoCurrencyEnum_USD;

  static Serializer<SignupSchoolPriceDtoCurrencyEnum> get serializer =>
      _$signupSchoolPriceDtoCurrencyEnumSerializer;

  const SignupSchoolPriceDtoCurrencyEnum._(String name) : super(name);

  static BuiltSet<SignupSchoolPriceDtoCurrencyEnum> get values =>
      _$signupSchoolPriceDtoCurrencyEnumValues;
  static SignupSchoolPriceDtoCurrencyEnum valueOf(String name) =>
      _$signupSchoolPriceDtoCurrencyEnumValueOf(name);
}

class SignupSchoolPriceDtoPeriodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'term')
  static const SignupSchoolPriceDtoPeriodEnum term =
      _$signupSchoolPriceDtoPeriodEnum_term;
  @BuiltValueEnumConst(wireName: r'month')
  static const SignupSchoolPriceDtoPeriodEnum month =
      _$signupSchoolPriceDtoPeriodEnum_month;

  static Serializer<SignupSchoolPriceDtoPeriodEnum> get serializer =>
      _$signupSchoolPriceDtoPeriodEnumSerializer;

  const SignupSchoolPriceDtoPeriodEnum._(String name) : super(name);

  static BuiltSet<SignupSchoolPriceDtoPeriodEnum> get values =>
      _$signupSchoolPriceDtoPeriodEnumValues;
  static SignupSchoolPriceDtoPeriodEnum valueOf(String name) =>
      _$signupSchoolPriceDtoPeriodEnumValueOf(name);
}
