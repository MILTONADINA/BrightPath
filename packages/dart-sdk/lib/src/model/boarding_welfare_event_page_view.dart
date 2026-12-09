//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/boarding_welfare_event_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/boarding_placement_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_welfare_event_page_view.g.dart';

/// BoardingWelfareEventPageView
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class BoardingWelfareEventPageView
    implements
        Built<
          BoardingWelfareEventPageView,
          BoardingWelfareEventPageViewBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<BoardingWelfareEventView> get data;

  @BuiltValueField(wireName: r'meta')
  BoardingPlacementListMetaDto get meta;

  BoardingWelfareEventPageView._();

  factory BoardingWelfareEventPageView([
    void updates(BoardingWelfareEventPageViewBuilder b),
  ]) = _$BoardingWelfareEventPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingWelfareEventPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingWelfareEventPageView> get serializer =>
      _$BoardingWelfareEventPageViewSerializer();
}

class _$BoardingWelfareEventPageViewSerializer
    implements PrimitiveSerializer<BoardingWelfareEventPageView> {
  @override
  final Iterable<Type> types = const [
    BoardingWelfareEventPageView,
    _$BoardingWelfareEventPageView,
  ];

  @override
  final String wireName = r'BoardingWelfareEventPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingWelfareEventPageView object, {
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
        FullType(BoardingWelfareEventView),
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
    BoardingWelfareEventPageView object, {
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
    required BoardingWelfareEventPageViewBuilder result,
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
                      FullType(BoardingWelfareEventView),
                    ]),
                  )
                  as BuiltList<BoardingWelfareEventView>;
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
  BoardingWelfareEventPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingWelfareEventPageViewBuilder();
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
