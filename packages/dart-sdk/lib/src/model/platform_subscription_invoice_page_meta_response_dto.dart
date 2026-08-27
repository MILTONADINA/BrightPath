//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_subscription_invoice_page_meta_response_dto.g.dart';

/// PlatformSubscriptionInvoicePageMetaResponseDto
///
/// Properties:
/// * [total]
/// * [page]
/// * [limit]
/// * [hasMore]
@BuiltValue()
abstract class PlatformSubscriptionInvoicePageMetaResponseDto
    implements
        Built<
          PlatformSubscriptionInvoicePageMetaResponseDto,
          PlatformSubscriptionInvoicePageMetaResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  PlatformSubscriptionInvoicePageMetaResponseDto._();

  factory PlatformSubscriptionInvoicePageMetaResponseDto([
    void updates(PlatformSubscriptionInvoicePageMetaResponseDtoBuilder b),
  ]) = _$PlatformSubscriptionInvoicePageMetaResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    PlatformSubscriptionInvoicePageMetaResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformSubscriptionInvoicePageMetaResponseDto>
  get serializer =>
      _$PlatformSubscriptionInvoicePageMetaResponseDtoSerializer();
}

class _$PlatformSubscriptionInvoicePageMetaResponseDtoSerializer
    implements
        PrimitiveSerializer<PlatformSubscriptionInvoicePageMetaResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformSubscriptionInvoicePageMetaResponseDto,
    _$PlatformSubscriptionInvoicePageMetaResponseDto,
  ];

  @override
  final String wireName = r'PlatformSubscriptionInvoicePageMetaResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformSubscriptionInvoicePageMetaResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformSubscriptionInvoicePageMetaResponseDto object, {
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
    required PlatformSubscriptionInvoicePageMetaResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformSubscriptionInvoicePageMetaResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformSubscriptionInvoicePageMetaResponseDtoBuilder();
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
