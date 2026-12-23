//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/delivery_observation_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'delivery_observation_page_dto.g.dart';

/// DeliveryObservationPageDto
///
/// Properties:
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class DeliveryObservationPageDto
    implements
        Built<DeliveryObservationPageDto, DeliveryObservationPageDtoBuilder> {
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  DeliveryObservationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<DeliveryObservationDto> get items;

  DeliveryObservationPageDto._();

  factory DeliveryObservationPageDto(
          [void updates(DeliveryObservationPageDtoBuilder b)]) =
      _$DeliveryObservationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DeliveryObservationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DeliveryObservationPageDto> get serializer =>
      _$DeliveryObservationPageDtoSerializer();
}

class _$DeliveryObservationPageDtoSerializer
    implements PrimitiveSerializer<DeliveryObservationPageDto> {
  @override
  final Iterable<Type> types = const [
    DeliveryObservationPageDto,
    _$DeliveryObservationPageDto
  ];

  @override
  final String wireName = r'DeliveryObservationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DeliveryObservationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(DeliveryObservationPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(DeliveryObservationDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DeliveryObservationPageDto object, {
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
    required DeliveryObservationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(DeliveryObservationPageDtoPaginationEnum),
          ) as DeliveryObservationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(DeliveryObservationDto)]),
          ) as BuiltList<DeliveryObservationDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DeliveryObservationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DeliveryObservationPageDtoBuilder();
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

class DeliveryObservationPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const DeliveryObservationPageDtoPaginationEnum LIVE_KEYSET =
      _$deliveryObservationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<DeliveryObservationPageDtoPaginationEnum> get serializer =>
      _$deliveryObservationPageDtoPaginationEnumSerializer;

  const DeliveryObservationPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<DeliveryObservationPageDtoPaginationEnum> get values =>
      _$deliveryObservationPageDtoPaginationEnumValues;
  static DeliveryObservationPageDtoPaginationEnum valueOf(String name) =>
      _$deliveryObservationPageDtoPaginationEnumValueOf(name);
}
