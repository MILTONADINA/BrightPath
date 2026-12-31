//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_unread_count_dto.g.dart';

/// NotificationUnreadCountDto
///
/// Properties:
/// * [count]
@BuiltValue()
abstract class NotificationUnreadCountDto
    implements
        Built<NotificationUnreadCountDto, NotificationUnreadCountDtoBuilder> {
  @BuiltValueField(wireName: r'count')
  num get count;

  NotificationUnreadCountDto._();

  factory NotificationUnreadCountDto(
          [void updates(NotificationUnreadCountDtoBuilder b)]) =
      _$NotificationUnreadCountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NotificationUnreadCountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotificationUnreadCountDto> get serializer =>
      _$NotificationUnreadCountDtoSerializer();
}

class _$NotificationUnreadCountDtoSerializer
    implements PrimitiveSerializer<NotificationUnreadCountDto> {
  @override
  final Iterable<Type> types = const [
    NotificationUnreadCountDto,
    _$NotificationUnreadCountDto
  ];

  @override
  final String wireName = r'NotificationUnreadCountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationUnreadCountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NotificationUnreadCountDto object, {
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
    required NotificationUnreadCountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NotificationUnreadCountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotificationUnreadCountDtoBuilder();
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
