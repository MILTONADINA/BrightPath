//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/boarding_leave_request_list_item_view.dart';
import 'package:brightpath_api/src/model/boarding_placement_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_leave_request_page_view.g.dart';

/// BoardingLeaveRequestPageView
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class BoardingLeaveRequestPageView
    implements
        Built<
          BoardingLeaveRequestPageView,
          BoardingLeaveRequestPageViewBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<BoardingLeaveRequestListItemView> get data;

  @BuiltValueField(wireName: r'meta')
  BoardingPlacementListMetaDto get meta;

  BoardingLeaveRequestPageView._();

  factory BoardingLeaveRequestPageView([
    void updates(BoardingLeaveRequestPageViewBuilder b),
  ]) = _$BoardingLeaveRequestPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingLeaveRequestPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingLeaveRequestPageView> get serializer =>
      _$BoardingLeaveRequestPageViewSerializer();
}

class _$BoardingLeaveRequestPageViewSerializer
    implements PrimitiveSerializer<BoardingLeaveRequestPageView> {
  @override
  final Iterable<Type> types = const [
    BoardingLeaveRequestPageView,
    _$BoardingLeaveRequestPageView,
  ];

  @override
  final String wireName = r'BoardingLeaveRequestPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingLeaveRequestPageView object, {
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
        FullType(BoardingLeaveRequestListItemView),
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
    BoardingLeaveRequestPageView object, {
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
    required BoardingLeaveRequestPageViewBuilder result,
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
                      FullType(BoardingLeaveRequestListItemView),
                    ]),
                  )
                  as BuiltList<BoardingLeaveRequestListItemView>;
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
  BoardingLeaveRequestPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingLeaveRequestPageViewBuilder();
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
