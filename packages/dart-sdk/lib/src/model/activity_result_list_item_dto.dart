//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_result_list_item_dto.g.dart';

/// ActivityResultListItemDto
///
/// Properties:
/// * [id]
/// * [participationId]
/// * [version] - Current (highest) version
/// * [value]
/// * [sourceRef]
/// * [published] - true only when a PUBLISHED recognition exists (FR-005)
/// * [createdAt]
@BuiltValue()
abstract class ActivityResultListItemDto
    implements
        Built<ActivityResultListItemDto, ActivityResultListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'participation_id')
  String get participationId;

  /// Current (highest) version
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  /// true only when a PUBLISHED recognition exists (FR-005)
  @BuiltValueField(wireName: r'published')
  bool get published;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ActivityResultListItemDto._();

  factory ActivityResultListItemDto([
    void updates(ActivityResultListItemDtoBuilder b),
  ]) = _$ActivityResultListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityResultListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityResultListItemDto> get serializer =>
      _$ActivityResultListItemDtoSerializer();
}

class _$ActivityResultListItemDtoSerializer
    implements PrimitiveSerializer<ActivityResultListItemDto> {
  @override
  final Iterable<Type> types = const [
    ActivityResultListItemDto,
    _$ActivityResultListItemDto,
  ];

  @override
  final String wireName = r'ActivityResultListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityResultListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'participation_id';
    yield serializers.serialize(
      object.participationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'published';
    yield serializers.serialize(
      object.published,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityResultListItemDto object, {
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
    required ActivityResultListItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'participation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.participationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        case r'published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.published = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityResultListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityResultListItemDtoBuilder();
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
