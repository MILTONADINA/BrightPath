//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/activity_event_list_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_event_list_page_dto.g.dart';

/// ActivityEventListPageDto
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
/// * [data]
@BuiltValue()
abstract class ActivityEventListPageDto
    implements
        Built<ActivityEventListPageDto, ActivityEventListPageDtoBuilder> {
  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'data')
  BuiltList<ActivityEventListItemDto> get data;

  ActivityEventListPageDto._();

  factory ActivityEventListPageDto([
    void updates(ActivityEventListPageDtoBuilder b),
  ]) = _$ActivityEventListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityEventListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityEventListPageDto> get serializer =>
      _$ActivityEventListPageDtoSerializer();
}

class _$ActivityEventListPageDtoSerializer
    implements PrimitiveSerializer<ActivityEventListPageDto> {
  @override
  final Iterable<Type> types = const [
    ActivityEventListPageDto,
    _$ActivityEventListPageDto,
  ];

  @override
  final String wireName = r'ActivityEventListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityEventListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ActivityEventListItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityEventListPageDto object, {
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
    required ActivityEventListPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ActivityEventListItemDto),
                    ]),
                  )
                  as BuiltList<ActivityEventListItemDto>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityEventListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityEventListPageDtoBuilder();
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
