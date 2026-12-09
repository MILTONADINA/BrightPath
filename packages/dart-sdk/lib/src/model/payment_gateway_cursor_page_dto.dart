//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/payment_gateway_cursor_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_gateway_cursor_page_dto.g.dart';

/// PaymentGatewayCursorPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PaymentGatewayCursorPageDto
    implements
        Built<PaymentGatewayCursorPageDto, PaymentGatewayCursorPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<PaymentGatewayCursorItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceCursorPageMetaDto get meta;

  PaymentGatewayCursorPageDto._();

  factory PaymentGatewayCursorPageDto([
    void updates(PaymentGatewayCursorPageDtoBuilder b),
  ]) = _$PaymentGatewayCursorPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentGatewayCursorPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentGatewayCursorPageDto> get serializer =>
      _$PaymentGatewayCursorPageDtoSerializer();
}

class _$PaymentGatewayCursorPageDtoSerializer
    implements PrimitiveSerializer<PaymentGatewayCursorPageDto> {
  @override
  final Iterable<Type> types = const [
    PaymentGatewayCursorPageDto,
    _$PaymentGatewayCursorPageDto,
  ];

  @override
  final String wireName = r'PaymentGatewayCursorPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentGatewayCursorPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PaymentGatewayCursorItemDto),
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
    PaymentGatewayCursorPageDto object, {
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
    required PaymentGatewayCursorPageDtoBuilder result,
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
                      FullType(PaymentGatewayCursorItemDto),
                    ]),
                  )
                  as BuiltList<PaymentGatewayCursorItemDto>;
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
  PaymentGatewayCursorPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentGatewayCursorPageDtoBuilder();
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
