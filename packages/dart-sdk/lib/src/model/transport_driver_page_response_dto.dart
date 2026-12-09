//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transport_driver_detail_dto.dart';
import 'package:brightpath_api/src/model/transport_driver_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_driver_page_response_dto.g.dart';

/// TransportDriverPageResponseDto
///
/// Properties:
/// * [items]
/// * [meta]
@BuiltValue()
abstract class TransportDriverPageResponseDto
    implements
        Built<
          TransportDriverPageResponseDto,
          TransportDriverPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<TransportDriverDetailDto> get items;

  @BuiltValueField(wireName: r'meta')
  TransportDriverPageMetaDto get meta;

  TransportDriverPageResponseDto._();

  factory TransportDriverPageResponseDto([
    void updates(TransportDriverPageResponseDtoBuilder b),
  ]) = _$TransportDriverPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportDriverPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportDriverPageResponseDto> get serializer =>
      _$TransportDriverPageResponseDtoSerializer();
}

class _$TransportDriverPageResponseDtoSerializer
    implements PrimitiveSerializer<TransportDriverPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    TransportDriverPageResponseDto,
    _$TransportDriverPageResponseDto,
  ];

  @override
  final String wireName = r'TransportDriverPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportDriverPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(TransportDriverDetailDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TransportDriverPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportDriverPageResponseDto object, {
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
    required TransportDriverPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TransportDriverDetailDto),
                    ]),
                  )
                  as BuiltList<TransportDriverDetailDto>;
          result.items.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TransportDriverPageMetaDto),
                  )
                  as TransportDriverPageMetaDto;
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
  TransportDriverPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportDriverPageResponseDtoBuilder();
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
