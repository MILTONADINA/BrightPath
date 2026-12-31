//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/price_list_region_price_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_regions_dto.g.dart';

/// PriceListRegionsDto
///
/// Properties:
/// * [KENYA]
/// * [AFRICA]
/// * [WORLD]
@BuiltValue()
abstract class PriceListRegionsDto
    implements Built<PriceListRegionsDto, PriceListRegionsDtoBuilder> {
  @BuiltValueField(wireName: r'KENYA')
  PriceListRegionPriceDto get KENYA;

  @BuiltValueField(wireName: r'AFRICA')
  PriceListRegionPriceDto get AFRICA;

  @BuiltValueField(wireName: r'WORLD')
  PriceListRegionPriceDto get WORLD;

  PriceListRegionsDto._();

  factory PriceListRegionsDto([void updates(PriceListRegionsDtoBuilder b)]) =
      _$PriceListRegionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListRegionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListRegionsDto> get serializer =>
      _$PriceListRegionsDtoSerializer();
}

class _$PriceListRegionsDtoSerializer
    implements PrimitiveSerializer<PriceListRegionsDto> {
  @override
  final Iterable<Type> types = const [
    PriceListRegionsDto,
    _$PriceListRegionsDto
  ];

  @override
  final String wireName = r'PriceListRegionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListRegionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'KENYA';
    yield serializers.serialize(
      object.KENYA,
      specifiedType: const FullType(PriceListRegionPriceDto),
    );
    yield r'AFRICA';
    yield serializers.serialize(
      object.AFRICA,
      specifiedType: const FullType(PriceListRegionPriceDto),
    );
    yield r'WORLD';
    yield serializers.serialize(
      object.WORLD,
      specifiedType: const FullType(PriceListRegionPriceDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PriceListRegionsDto object, {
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
    required PriceListRegionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'KENYA':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListRegionPriceDto),
          ) as PriceListRegionPriceDto;
          result.KENYA.replace(valueDes);
          break;
        case r'AFRICA':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListRegionPriceDto),
          ) as PriceListRegionPriceDto;
          result.AFRICA.replace(valueDes);
          break;
        case r'WORLD':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListRegionPriceDto),
          ) as PriceListRegionPriceDto;
          result.WORLD.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PriceListRegionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListRegionsDtoBuilder();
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
