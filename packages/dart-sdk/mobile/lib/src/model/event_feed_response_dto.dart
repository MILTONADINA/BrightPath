//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_mobile_api/src/model/event_feed_item_dto.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'event_feed_response_dto.g.dart';

/// EventFeedResponseDto
///
/// Properties:
/// * [events]
/// * [pagination]
/// * [nextCursor] - Opaque cursor for the next request
/// * [hasMore] - A further authorized page is immediately known
/// * [resyncRequired] - Client must perform authoritative bounded resynchronization
/// * [retryAfterMs]
@BuiltValue()
abstract class EventFeedResponseDto
    implements Built<EventFeedResponseDto, EventFeedResponseDtoBuilder> {
  @BuiltValueField(wireName: r'events')
  BuiltList<EventFeedItemDto> get events;

  @BuiltValueField(wireName: r'pagination')
  EventFeedResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  /// Opaque cursor for the next request
  @BuiltValueField(wireName: r'next_cursor')
  String get nextCursor;

  /// A further authorized page is immediately known
  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  /// Client must perform authoritative bounded resynchronization
  @BuiltValueField(wireName: r'resync_required')
  bool get resyncRequired;

  @BuiltValueField(wireName: r'retry_after_ms')
  num get retryAfterMs;

  EventFeedResponseDto._();

  factory EventFeedResponseDto([void updates(EventFeedResponseDtoBuilder b)]) =
      _$EventFeedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EventFeedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EventFeedResponseDto> get serializer =>
      _$EventFeedResponseDtoSerializer();
}

class _$EventFeedResponseDtoSerializer
    implements PrimitiveSerializer<EventFeedResponseDto> {
  @override
  final Iterable<Type> types = const [
    EventFeedResponseDto,
    _$EventFeedResponseDto
  ];

  @override
  final String wireName = r'EventFeedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EventFeedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'events';
    yield serializers.serialize(
      object.events,
      specifiedType: const FullType(BuiltList, [FullType(EventFeedItemDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(EventFeedResponseDtoPaginationEnum),
    );
    yield r'next_cursor';
    yield serializers.serialize(
      object.nextCursor,
      specifiedType: const FullType(String),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'resync_required';
    yield serializers.serialize(
      object.resyncRequired,
      specifiedType: const FullType(bool),
    );
    yield r'retry_after_ms';
    yield serializers.serialize(
      object.retryAfterMs,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EventFeedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EventFeedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'events':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(EventFeedItemDto)]),
          ) as BuiltList<EventFeedItemDto>;
          result.events.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EventFeedResponseDtoPaginationEnum),
          ) as EventFeedResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.nextCursor = valueDes;
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'resync_required':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.resyncRequired = valueDes;
          break;
        case r'retry_after_ms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.retryAfterMs = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EventFeedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EventFeedResponseDtoBuilder();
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

class EventFeedResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EventFeedResponseDtoPaginationEnum LIVE_KEYSET =
      _$eventFeedResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<EventFeedResponseDtoPaginationEnum> get serializer =>
      _$eventFeedResponseDtoPaginationEnumSerializer;

  const EventFeedResponseDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<EventFeedResponseDtoPaginationEnum> get values =>
      _$eventFeedResponseDtoPaginationEnumValues;
  static EventFeedResponseDtoPaginationEnum valueOf(String name) =>
      _$eventFeedResponseDtoPaginationEnumValueOf(name);
}
