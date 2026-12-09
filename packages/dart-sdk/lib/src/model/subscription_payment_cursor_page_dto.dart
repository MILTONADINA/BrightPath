//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/subscription_payment_cursor_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subscription_payment_cursor_page_dto.g.dart';

/// SubscriptionPaymentCursorPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class SubscriptionPaymentCursorPageDto
    implements
        Built<
          SubscriptionPaymentCursorPageDto,
          SubscriptionPaymentCursorPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<SubscriptionPaymentCursorItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceCursorPageMetaDto get meta;

  SubscriptionPaymentCursorPageDto._();

  factory SubscriptionPaymentCursorPageDto([
    void updates(SubscriptionPaymentCursorPageDtoBuilder b),
  ]) = _$SubscriptionPaymentCursorPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscriptionPaymentCursorPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubscriptionPaymentCursorPageDto> get serializer =>
      _$SubscriptionPaymentCursorPageDtoSerializer();
}

class _$SubscriptionPaymentCursorPageDtoSerializer
    implements PrimitiveSerializer<SubscriptionPaymentCursorPageDto> {
  @override
  final Iterable<Type> types = const [
    SubscriptionPaymentCursorPageDto,
    _$SubscriptionPaymentCursorPageDto,
  ];

  @override
  final String wireName = r'SubscriptionPaymentCursorPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubscriptionPaymentCursorPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SubscriptionPaymentCursorItemDto),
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
    SubscriptionPaymentCursorPageDto object, {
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
    required SubscriptionPaymentCursorPageDtoBuilder result,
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
                      FullType(SubscriptionPaymentCursorItemDto),
                    ]),
                  )
                  as BuiltList<SubscriptionPaymentCursorItemDto>;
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
  SubscriptionPaymentCursorPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubscriptionPaymentCursorPageDtoBuilder();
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
