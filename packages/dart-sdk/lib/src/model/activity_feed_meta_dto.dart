//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/activity_category_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_feed_meta_dto.g.dart';

/// ActivityFeedMetaDto
///
/// Properties:
/// * [limit] - Page size applied
/// * [hasMore] - True when more rows follow this page
/// * [nextCursor] - Opaque cursor for the next page, null on the last page
/// * [mode]
/// * [categories]
@BuiltValue()
abstract class ActivityFeedMetaDto
    implements Built<ActivityFeedMetaDto, ActivityFeedMetaDtoBuilder> {
  /// Page size applied
  @BuiltValueField(wireName: r'limit')
  int get limit;

  /// True when more rows follow this page
  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Opaque cursor for the next page, null on the last page
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'mode')
  ActivityFeedMetaDtoModeEnum get mode;
  // enum modeEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'categories')
  BuiltList<ActivityCategoryDto> get categories;

  ActivityFeedMetaDto._();

  factory ActivityFeedMetaDto([void updates(ActivityFeedMetaDtoBuilder b)]) =
      _$ActivityFeedMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityFeedMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityFeedMetaDto> get serializer =>
      _$ActivityFeedMetaDtoSerializer();
}

class _$ActivityFeedMetaDtoSerializer
    implements PrimitiveSerializer<ActivityFeedMetaDto> {
  @override
  final Iterable<Type> types = const [
    ActivityFeedMetaDto,
    _$ActivityFeedMetaDto,
  ];

  @override
  final String wireName = r'ActivityFeedMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityFeedMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(ActivityFeedMetaDtoModeEnum),
    );
    yield r'categories';
    yield serializers.serialize(
      object.categories,
      specifiedType: const FullType(BuiltList, [FullType(ActivityCategoryDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityFeedMetaDto object, {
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
    required ActivityFeedMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ActivityFeedMetaDtoModeEnum),
          ) as ActivityFeedMetaDtoModeEnum;
          result.mode = valueDes;
          break;
        case r'categories':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(ActivityCategoryDto),
            ]),
          ) as BuiltList<ActivityCategoryDto>;
          result.categories.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityFeedMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityFeedMetaDtoBuilder();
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

class ActivityFeedMetaDtoModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ActivityFeedMetaDtoModeEnum LIVE_KEYSET =
      _$activityFeedMetaDtoModeEnum_LIVE_KEYSET;

  static Serializer<ActivityFeedMetaDtoModeEnum> get serializer =>
      _$activityFeedMetaDtoModeEnumSerializer;

  const ActivityFeedMetaDtoModeEnum._(String name) : super(name);

  static BuiltSet<ActivityFeedMetaDtoModeEnum> get values =>
      _$activityFeedMetaDtoModeEnumValues;
  static ActivityFeedMetaDtoModeEnum valueOf(String name) =>
      _$activityFeedMetaDtoModeEnumValueOf(name);
}
