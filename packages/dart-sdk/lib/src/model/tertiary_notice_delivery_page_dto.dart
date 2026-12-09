//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_notice_delivery_dto.dart';
import 'package:brightpath_api/src/model/tertiary_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_notice_delivery_page_dto.g.dart';

/// TertiaryNoticeDeliveryPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TertiaryNoticeDeliveryPageDto
    implements
        Built<
          TertiaryNoticeDeliveryPageDto,
          TertiaryNoticeDeliveryPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryNoticeDeliveryDto> get data;

  @BuiltValueField(wireName: r'meta')
  TertiaryPageMetaDto get meta;

  TertiaryNoticeDeliveryPageDto._();

  factory TertiaryNoticeDeliveryPageDto([
    void updates(TertiaryNoticeDeliveryPageDtoBuilder b),
  ]) = _$TertiaryNoticeDeliveryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryNoticeDeliveryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryNoticeDeliveryPageDto> get serializer =>
      _$TertiaryNoticeDeliveryPageDtoSerializer();
}

class _$TertiaryNoticeDeliveryPageDtoSerializer
    implements PrimitiveSerializer<TertiaryNoticeDeliveryPageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryNoticeDeliveryPageDto,
    _$TertiaryNoticeDeliveryPageDto,
  ];

  @override
  final String wireName = r'TertiaryNoticeDeliveryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryNoticeDeliveryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryNoticeDeliveryDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TertiaryPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryNoticeDeliveryPageDto object, {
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
    required TertiaryNoticeDeliveryPageDtoBuilder result,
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
                      FullType(TertiaryNoticeDeliveryDto),
                    ]),
                  )
                  as BuiltList<TertiaryNoticeDeliveryDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TertiaryPageMetaDto),
                  )
                  as TertiaryPageMetaDto;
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
  TertiaryNoticeDeliveryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryNoticeDeliveryPageDtoBuilder();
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
