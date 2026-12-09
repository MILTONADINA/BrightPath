//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transport_route_list_item_dto.dart';
import 'package:brightpath_api/src/model/transport_route_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_route_page_response_dto.g.dart';

/// TransportRoutePageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TransportRoutePageResponseDto
    implements
        Built<
          TransportRoutePageResponseDto,
          TransportRoutePageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TransportRouteListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  TransportRoutePageMetaDto get meta;

  TransportRoutePageResponseDto._();

  factory TransportRoutePageResponseDto([
    void updates(TransportRoutePageResponseDtoBuilder b),
  ]) = _$TransportRoutePageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportRoutePageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportRoutePageResponseDto> get serializer =>
      _$TransportRoutePageResponseDtoSerializer();
}

class _$TransportRoutePageResponseDtoSerializer
    implements PrimitiveSerializer<TransportRoutePageResponseDto> {
  @override
  final Iterable<Type> types = const [
    TransportRoutePageResponseDto,
    _$TransportRoutePageResponseDto,
  ];

  @override
  final String wireName = r'TransportRoutePageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportRoutePageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TransportRouteListItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TransportRoutePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportRoutePageResponseDto object, {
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
    required TransportRoutePageResponseDtoBuilder result,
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
                      FullType(TransportRouteListItemDto),
                    ]),
                  )
                  as BuiltList<TransportRouteListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TransportRoutePageMetaDto),
                  )
                  as TransportRoutePageMetaDto;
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
  TransportRoutePageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportRoutePageResponseDtoBuilder();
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
