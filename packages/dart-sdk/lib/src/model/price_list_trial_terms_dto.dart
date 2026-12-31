//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_trial_terms_dto.g.dart';

/// PriceListTrialTermsDto
///
/// Properties:
/// * [lengthDays]
/// * [smsAllowance]
@BuiltValue()
abstract class PriceListTrialTermsDto
    implements Built<PriceListTrialTermsDto, PriceListTrialTermsDtoBuilder> {
  @BuiltValueField(wireName: r'length_days')
  num get lengthDays;

  @BuiltValueField(wireName: r'sms_allowance')
  num get smsAllowance;

  PriceListTrialTermsDto._();

  factory PriceListTrialTermsDto(
          [void updates(PriceListTrialTermsDtoBuilder b)]) =
      _$PriceListTrialTermsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListTrialTermsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListTrialTermsDto> get serializer =>
      _$PriceListTrialTermsDtoSerializer();
}

class _$PriceListTrialTermsDtoSerializer
    implements PrimitiveSerializer<PriceListTrialTermsDto> {
  @override
  final Iterable<Type> types = const [
    PriceListTrialTermsDto,
    _$PriceListTrialTermsDto
  ];

  @override
  final String wireName = r'PriceListTrialTermsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListTrialTermsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'length_days';
    yield serializers.serialize(
      object.lengthDays,
      specifiedType: const FullType(num),
    );
    yield r'sms_allowance';
    yield serializers.serialize(
      object.smsAllowance,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PriceListTrialTermsDto object, {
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
    required PriceListTrialTermsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'length_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.lengthDays = valueDes;
          break;
        case r'sms_allowance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.smsAllowance = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PriceListTrialTermsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListTrialTermsDtoBuilder();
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
