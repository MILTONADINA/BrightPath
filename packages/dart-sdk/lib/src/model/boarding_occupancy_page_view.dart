//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/boarding_occupancy_entry_view.dart';
import 'package:brightpath_api/src/model/boarding_placement_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_occupancy_page_view.g.dart';

/// BoardingOccupancyPageView
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class BoardingOccupancyPageView
    implements
        Built<BoardingOccupancyPageView, BoardingOccupancyPageViewBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<BoardingOccupancyEntryView> get data;

  @BuiltValueField(wireName: r'meta')
  BoardingPlacementListMetaDto get meta;

  BoardingOccupancyPageView._();

  factory BoardingOccupancyPageView([
    void updates(BoardingOccupancyPageViewBuilder b),
  ]) = _$BoardingOccupancyPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingOccupancyPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingOccupancyPageView> get serializer =>
      _$BoardingOccupancyPageViewSerializer();
}

class _$BoardingOccupancyPageViewSerializer
    implements PrimitiveSerializer<BoardingOccupancyPageView> {
  @override
  final Iterable<Type> types = const [
    BoardingOccupancyPageView,
    _$BoardingOccupancyPageView,
  ];

  @override
  final String wireName = r'BoardingOccupancyPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingOccupancyPageView object, {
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
        FullType(BoardingOccupancyEntryView),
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
    BoardingOccupancyPageView object, {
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
    required BoardingOccupancyPageViewBuilder result,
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
                      FullType(BoardingOccupancyEntryView),
                    ]),
                  )
                  as BuiltList<BoardingOccupancyEntryView>;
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
  BoardingOccupancyPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingOccupancyPageViewBuilder();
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
