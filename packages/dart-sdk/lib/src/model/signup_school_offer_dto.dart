//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/signup_school_price_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'signup_school_offer_dto.g.dart';

/// SignupSchoolOfferDto
///
/// Properties:
/// * [schoolRef]
/// * [trialDays]
/// * [trialTermsRef]
/// * [price]
@BuiltValue()
abstract class SignupSchoolOfferDto
    implements Built<SignupSchoolOfferDto, SignupSchoolOfferDtoBuilder> {
  @BuiltValueField(wireName: r'school_ref')
  String get schoolRef;

  @BuiltValueField(wireName: r'trial_days')
  num get trialDays;

  @BuiltValueField(wireName: r'trial_terms_ref')
  String get trialTermsRef;

  @BuiltValueField(wireName: r'price')
  SignupSchoolPriceDto get price;

  SignupSchoolOfferDto._();

  factory SignupSchoolOfferDto([void updates(SignupSchoolOfferDtoBuilder b)]) =
      _$SignupSchoolOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SignupSchoolOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SignupSchoolOfferDto> get serializer =>
      _$SignupSchoolOfferDtoSerializer();
}

class _$SignupSchoolOfferDtoSerializer
    implements PrimitiveSerializer<SignupSchoolOfferDto> {
  @override
  final Iterable<Type> types = const [
    SignupSchoolOfferDto,
    _$SignupSchoolOfferDto
  ];

  @override
  final String wireName = r'SignupSchoolOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SignupSchoolOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'school_ref';
    yield serializers.serialize(
      object.schoolRef,
      specifiedType: const FullType(String),
    );
    yield r'trial_days';
    yield serializers.serialize(
      object.trialDays,
      specifiedType: const FullType(num),
    );
    yield r'trial_terms_ref';
    yield serializers.serialize(
      object.trialTermsRef,
      specifiedType: const FullType(String),
    );
    yield r'price';
    yield serializers.serialize(
      object.price,
      specifiedType: const FullType(SignupSchoolPriceDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SignupSchoolOfferDto object, {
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
    required SignupSchoolOfferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'school_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolRef = valueDes;
          break;
        case r'trial_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.trialDays = valueDes;
          break;
        case r'trial_terms_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.trialTermsRef = valueDes;
          break;
        case r'price':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SignupSchoolPriceDto),
          ) as SignupSchoolPriceDto;
          result.price.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SignupSchoolOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SignupSchoolOfferDtoBuilder();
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
