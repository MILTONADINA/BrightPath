//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/activity_result_list_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_result_list_page_dto.g.dart';

/// ActivityResultListPageDto
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
/// * [data]
@BuiltValue()
abstract class ActivityResultListPageDto
    implements
        Built<ActivityResultListPageDto, ActivityResultListPageDtoBuilder> {
  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'data')
  BuiltList<ActivityResultListItemDto> get data;

  ActivityResultListPageDto._();

  factory ActivityResultListPageDto([
    void updates(ActivityResultListPageDtoBuilder b),
  ]) = _$ActivityResultListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityResultListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityResultListPageDto> get serializer =>
      _$ActivityResultListPageDtoSerializer();
}

class _$ActivityResultListPageDtoSerializer
    implements PrimitiveSerializer<ActivityResultListPageDto> {
  @override
  final Iterable<Type> types = const [
    ActivityResultListPageDto,
    _$ActivityResultListPageDto,
  ];

  @override
  final String wireName = r'ActivityResultListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityResultListPageDto object, {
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
        FullType(ActivityResultListItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityResultListPageDto object, {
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
    required ActivityResultListPageDtoBuilder result,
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
                      FullType(ActivityResultListItemDto),
                    ]),
                  )
                  as BuiltList<ActivityResultListItemDto>;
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
  ActivityResultListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityResultListPageDtoBuilder();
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
