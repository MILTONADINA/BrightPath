//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/activity_feed_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/activity_feed_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_feed_page_dto.g.dart';

/// ActivityFeedPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ActivityFeedPageDto
    implements Built<ActivityFeedPageDto, ActivityFeedPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<ActivityFeedItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  ActivityFeedMetaDto get meta;

  ActivityFeedPageDto._();

  factory ActivityFeedPageDto([void updates(ActivityFeedPageDtoBuilder b)]) =
      _$ActivityFeedPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityFeedPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityFeedPageDto> get serializer =>
      _$ActivityFeedPageDtoSerializer();
}

class _$ActivityFeedPageDtoSerializer
    implements PrimitiveSerializer<ActivityFeedPageDto> {
  @override
  final Iterable<Type> types = const [
    ActivityFeedPageDto,
    _$ActivityFeedPageDto,
  ];

  @override
  final String wireName = r'ActivityFeedPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityFeedPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(ActivityFeedItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ActivityFeedMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityFeedPageDto object, {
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
    required ActivityFeedPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(ActivityFeedItemDto),
            ]),
          ) as BuiltList<ActivityFeedItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ActivityFeedMetaDto),
          ) as ActivityFeedMetaDto;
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
  ActivityFeedPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityFeedPageDtoBuilder();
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
