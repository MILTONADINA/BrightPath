//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/boarding_placement_list_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/boarding_placement_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_placement_list_page_dto.g.dart';

/// BoardingPlacementListPageDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class BoardingPlacementListPageDto
    implements
        Built<
          BoardingPlacementListPageDto,
          BoardingPlacementListPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<BoardingPlacementListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  BoardingPlacementListMetaDto get meta;

  BoardingPlacementListPageDto._();

  factory BoardingPlacementListPageDto([
    void updates(BoardingPlacementListPageDtoBuilder b),
  ]) = _$BoardingPlacementListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingPlacementListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingPlacementListPageDto> get serializer =>
      _$BoardingPlacementListPageDtoSerializer();
}

class _$BoardingPlacementListPageDtoSerializer
    implements PrimitiveSerializer<BoardingPlacementListPageDto> {
  @override
  final Iterable<Type> types = const [
    BoardingPlacementListPageDto,
    _$BoardingPlacementListPageDto,
  ];

  @override
  final String wireName = r'BoardingPlacementListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingPlacementListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(BoardingPlacementListItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(BoardingPlacementListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingPlacementListPageDto object, {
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
    required BoardingPlacementListPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BoardingPlacementListItemDto),
                    ]),
                  )
                  as BuiltList<BoardingPlacementListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BoardingPlacementListMetaDto),
                  )
                  as BoardingPlacementListMetaDto;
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
  BoardingPlacementListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingPlacementListPageDtoBuilder();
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
