//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_currency_consequence_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_billing_consequences_dto.g.dart';

/// SaasLifecycleBillingConsequencesDto
///
/// Properties:
/// * [currencies]
/// * [refundRow]
@BuiltValue()
abstract class SaasLifecycleBillingConsequencesDto
    implements
        Built<
          SaasLifecycleBillingConsequencesDto,
          SaasLifecycleBillingConsequencesDtoBuilder
        > {
  @BuiltValueField(wireName: r'currencies')
  BuiltList<SaasLifecycleCurrencyConsequenceDto> get currencies;

  @BuiltValueField(wireName: r'refund_row')
  String? get refundRow;

  SaasLifecycleBillingConsequencesDto._();

  factory SaasLifecycleBillingConsequencesDto([
    void updates(SaasLifecycleBillingConsequencesDtoBuilder b),
  ]) = _$SaasLifecycleBillingConsequencesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleBillingConsequencesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleBillingConsequencesDto> get serializer =>
      _$SaasLifecycleBillingConsequencesDtoSerializer();
}

class _$SaasLifecycleBillingConsequencesDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleBillingConsequencesDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleBillingConsequencesDto,
    _$SaasLifecycleBillingConsequencesDto,
  ];

  @override
  final String wireName = r'SaasLifecycleBillingConsequencesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleBillingConsequencesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [
        FullType(SaasLifecycleCurrencyConsequenceDto),
      ]),
    );
    if (object.refundRow != null) {
      yield r'refund_row';
      yield serializers.serialize(
        object.refundRow,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleBillingConsequencesDto object, {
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
    required SaasLifecycleBillingConsequencesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SaasLifecycleCurrencyConsequenceDto),
                    ]),
                  )
                  as BuiltList<SaasLifecycleCurrencyConsequenceDto>;
          result.currencies.replace(valueDes);
          break;
        case r'refund_row':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.refundRow = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleBillingConsequencesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleBillingConsequencesDtoBuilder();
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
