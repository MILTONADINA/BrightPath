//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_invoice_currency_total_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_subscription_invoice_totals_response_dto.g.dart';

/// PlatformSubscriptionInvoiceTotalsResponseDto
///
/// Properties:
/// * [paid]
/// * [pending]
/// * [overdue]
@BuiltValue()
abstract class PlatformSubscriptionInvoiceTotalsResponseDto
    implements
        Built<
          PlatformSubscriptionInvoiceTotalsResponseDto,
          PlatformSubscriptionInvoiceTotalsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'paid')
  BuiltList<PlatformInvoiceCurrencyTotalResponseDto> get paid;

  @BuiltValueField(wireName: r'pending')
  BuiltList<PlatformInvoiceCurrencyTotalResponseDto> get pending;

  @BuiltValueField(wireName: r'overdue')
  BuiltList<PlatformInvoiceCurrencyTotalResponseDto> get overdue;

  PlatformSubscriptionInvoiceTotalsResponseDto._();

  factory PlatformSubscriptionInvoiceTotalsResponseDto([
    void updates(PlatformSubscriptionInvoiceTotalsResponseDtoBuilder b),
  ]) = _$PlatformSubscriptionInvoiceTotalsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    PlatformSubscriptionInvoiceTotalsResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformSubscriptionInvoiceTotalsResponseDto>
  get serializer => _$PlatformSubscriptionInvoiceTotalsResponseDtoSerializer();
}

class _$PlatformSubscriptionInvoiceTotalsResponseDtoSerializer
    implements
        PrimitiveSerializer<PlatformSubscriptionInvoiceTotalsResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformSubscriptionInvoiceTotalsResponseDto,
    _$PlatformSubscriptionInvoiceTotalsResponseDto,
  ];

  @override
  final String wireName = r'PlatformSubscriptionInvoiceTotalsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformSubscriptionInvoiceTotalsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'paid';
    yield serializers.serialize(
      object.paid,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformInvoiceCurrencyTotalResponseDto),
      ]),
    );
    yield r'pending';
    yield serializers.serialize(
      object.pending,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformInvoiceCurrencyTotalResponseDto),
      ]),
    );
    yield r'overdue';
    yield serializers.serialize(
      object.overdue,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformInvoiceCurrencyTotalResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformSubscriptionInvoiceTotalsResponseDto object, {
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
    required PlatformSubscriptionInvoiceTotalsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'paid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformInvoiceCurrencyTotalResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformInvoiceCurrencyTotalResponseDto>;
          result.paid.replace(valueDes);
          break;
        case r'pending':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformInvoiceCurrencyTotalResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformInvoiceCurrencyTotalResponseDto>;
          result.pending.replace(valueDes);
          break;
        case r'overdue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformInvoiceCurrencyTotalResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformInvoiceCurrencyTotalResponseDto>;
          result.overdue.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformSubscriptionInvoiceTotalsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformSubscriptionInvoiceTotalsResponseDtoBuilder();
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
