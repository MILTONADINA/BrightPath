//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/subscription_invoice_cursor_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subscription_invoice_cursor_page_dto.g.dart';

/// SubscriptionInvoiceCursorPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class SubscriptionInvoiceCursorPageDto
    implements
        Built<
          SubscriptionInvoiceCursorPageDto,
          SubscriptionInvoiceCursorPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<SubscriptionInvoiceCursorItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceCursorPageMetaDto get meta;

  SubscriptionInvoiceCursorPageDto._();

  factory SubscriptionInvoiceCursorPageDto([
    void updates(SubscriptionInvoiceCursorPageDtoBuilder b),
  ]) = _$SubscriptionInvoiceCursorPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscriptionInvoiceCursorPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubscriptionInvoiceCursorPageDto> get serializer =>
      _$SubscriptionInvoiceCursorPageDtoSerializer();
}

class _$SubscriptionInvoiceCursorPageDtoSerializer
    implements PrimitiveSerializer<SubscriptionInvoiceCursorPageDto> {
  @override
  final Iterable<Type> types = const [
    SubscriptionInvoiceCursorPageDto,
    _$SubscriptionInvoiceCursorPageDto,
  ];

  @override
  final String wireName = r'SubscriptionInvoiceCursorPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubscriptionInvoiceCursorPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SubscriptionInvoiceCursorItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinanceCursorPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubscriptionInvoiceCursorPageDto object, {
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
    required SubscriptionInvoiceCursorPageDtoBuilder result,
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
                      FullType(SubscriptionInvoiceCursorItemDto),
                    ]),
                  )
                  as BuiltList<SubscriptionInvoiceCursorItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceCursorPageMetaDto),
                  )
                  as FinanceCursorPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubscriptionInvoiceCursorPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubscriptionInvoiceCursorPageDtoBuilder();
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
