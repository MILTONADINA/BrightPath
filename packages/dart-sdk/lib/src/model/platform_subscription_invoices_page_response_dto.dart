//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/platform_subscription_invoice_page_meta_response_dto.dart';
import 'package:brightpath_api/src/model/platform_subscription_invoice_row_response_dto.dart';
import 'package:brightpath_api/src/model/platform_subscription_invoice_totals_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_subscription_invoices_page_response_dto.g.dart';

/// PlatformSubscriptionInvoicesPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [totals]
@BuiltValue()
abstract class PlatformSubscriptionInvoicesPageResponseDto
    implements
        Built<
          PlatformSubscriptionInvoicesPageResponseDto,
          PlatformSubscriptionInvoicesPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<PlatformSubscriptionInvoiceRowResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  PlatformSubscriptionInvoicePageMetaResponseDto get meta;

  @BuiltValueField(wireName: r'totals')
  PlatformSubscriptionInvoiceTotalsResponseDto get totals;

  PlatformSubscriptionInvoicesPageResponseDto._();

  factory PlatformSubscriptionInvoicesPageResponseDto([
    void updates(PlatformSubscriptionInvoicesPageResponseDtoBuilder b),
  ]) = _$PlatformSubscriptionInvoicesPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformSubscriptionInvoicesPageResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformSubscriptionInvoicesPageResponseDto>
  get serializer => _$PlatformSubscriptionInvoicesPageResponseDtoSerializer();
}

class _$PlatformSubscriptionInvoicesPageResponseDtoSerializer
    implements
        PrimitiveSerializer<PlatformSubscriptionInvoicesPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformSubscriptionInvoicesPageResponseDto,
    _$PlatformSubscriptionInvoicesPageResponseDto,
  ];

  @override
  final String wireName = r'PlatformSubscriptionInvoicesPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformSubscriptionInvoicesPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformSubscriptionInvoiceRowResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(
        PlatformSubscriptionInvoicePageMetaResponseDto,
      ),
    );
    yield r'totals';
    yield serializers.serialize(
      object.totals,
      specifiedType: const FullType(
        PlatformSubscriptionInvoiceTotalsResponseDto,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformSubscriptionInvoicesPageResponseDto object, {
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
    required PlatformSubscriptionInvoicesPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformSubscriptionInvoiceRowResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformSubscriptionInvoiceRowResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlatformSubscriptionInvoicePageMetaResponseDto,
                    ),
                  )
                  as PlatformSubscriptionInvoicePageMetaResponseDto;
          result.meta.replace(valueDes);
          break;
        case r'totals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlatformSubscriptionInvoiceTotalsResponseDto,
                    ),
                  )
                  as PlatformSubscriptionInvoiceTotalsResponseDto;
          result.totals.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformSubscriptionInvoicesPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformSubscriptionInvoicesPageResponseDtoBuilder();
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
