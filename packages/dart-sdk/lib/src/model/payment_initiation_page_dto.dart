//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payment_status_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_initiation_page_dto.g.dart';

/// PaymentInitiationPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class PaymentInitiationPageDto
    implements
        Built<PaymentInitiationPageDto, PaymentInitiationPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PaymentInitiationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<PaymentStatusView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  PaymentInitiationPageDto._();

  factory PaymentInitiationPageDto(
          [void updates(PaymentInitiationPageDtoBuilder b)]) =
      _$PaymentInitiationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentInitiationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentInitiationPageDto> get serializer =>
      _$PaymentInitiationPageDtoSerializer();
}

class _$PaymentInitiationPageDtoSerializer
    implements PrimitiveSerializer<PaymentInitiationPageDto> {
  @override
  final Iterable<Type> types = const [
    PaymentInitiationPageDto,
    _$PaymentInitiationPageDto
  ];

  @override
  final String wireName = r'PaymentInitiationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentInitiationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PaymentInitiationPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(PaymentStatusView)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentInitiationPageDto object, {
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
    required PaymentInitiationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(PaymentInitiationPageDtoPaginationEnum),
          ) as PaymentInitiationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PaymentStatusView)]),
          ) as BuiltList<PaymentStatusView>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentInitiationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentInitiationPageDtoBuilder();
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

class PaymentInitiationPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PaymentInitiationPageDtoPaginationEnum LIVE_KEYSET =
      _$paymentInitiationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PaymentInitiationPageDtoPaginationEnum> get serializer =>
      _$paymentInitiationPageDtoPaginationEnumSerializer;

  const PaymentInitiationPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PaymentInitiationPageDtoPaginationEnum> get values =>
      _$paymentInitiationPageDtoPaginationEnumValues;
  static PaymentInitiationPageDtoPaginationEnum valueOf(String name) =>
      _$paymentInitiationPageDtoPaginationEnumValueOf(name);
}
