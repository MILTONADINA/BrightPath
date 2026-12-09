//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_job_queue_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_job_moderation_queue_page_dto.g.dart';

/// AlumniJobModerationQueuePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniJobModerationQueuePageDto
    implements
        Built<
          AlumniJobModerationQueuePageDto,
          AlumniJobModerationQueuePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniJobQueueItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniJobModerationQueuePageDto._();

  factory AlumniJobModerationQueuePageDto([
    void updates(AlumniJobModerationQueuePageDtoBuilder b),
  ]) = _$AlumniJobModerationQueuePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobModerationQueuePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobModerationQueuePageDto> get serializer =>
      _$AlumniJobModerationQueuePageDtoSerializer();
}

class _$AlumniJobModerationQueuePageDtoSerializer
    implements PrimitiveSerializer<AlumniJobModerationQueuePageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobModerationQueuePageDto,
    _$AlumniJobModerationQueuePageDto,
  ];

  @override
  final String wireName = r'AlumniJobModerationQueuePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobModerationQueuePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniJobQueueItemDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJobModerationQueuePageDto object, {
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
    required AlumniJobModerationQueuePageDtoBuilder result,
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
                      FullType(AlumniJobQueueItemDto),
                    ]),
                  )
                  as BuiltList<AlumniJobQueueItemDto>;
          result.items.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJobModerationQueuePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobModerationQueuePageDtoBuilder();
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
