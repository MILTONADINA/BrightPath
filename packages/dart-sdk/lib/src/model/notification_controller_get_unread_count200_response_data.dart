//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_controller_get_unread_count200_response_data.g.dart';

/// NotificationControllerGetUnreadCount200ResponseData
///
/// Properties:
/// * [count]
@BuiltValue()
abstract class NotificationControllerGetUnreadCount200ResponseData
    implements
        Built<NotificationControllerGetUnreadCount200ResponseData,
            NotificationControllerGetUnreadCount200ResponseDataBuilder> {
  @BuiltValueField(wireName: r'count')
  num? get count;

  NotificationControllerGetUnreadCount200ResponseData._();

  factory NotificationControllerGetUnreadCount200ResponseData(
          [void updates(
              NotificationControllerGetUnreadCount200ResponseDataBuilder b)]) =
      _$NotificationControllerGetUnreadCount200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          NotificationControllerGetUnreadCount200ResponseDataBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotificationControllerGetUnreadCount200ResponseData>
      get serializer =>
          _$NotificationControllerGetUnreadCount200ResponseDataSerializer();
}

class _$NotificationControllerGetUnreadCount200ResponseDataSerializer
    implements
        PrimitiveSerializer<
            NotificationControllerGetUnreadCount200ResponseData> {
  @override
  final Iterable<Type> types = const [
    NotificationControllerGetUnreadCount200ResponseData,
    _$NotificationControllerGetUnreadCount200ResponseData
  ];

  @override
  final String wireName =
      r'NotificationControllerGetUnreadCount200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationControllerGetUnreadCount200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.count != null) {
      yield r'count';
      yield serializers.serialize(
        object.count,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    NotificationControllerGetUnreadCount200ResponseData object, {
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
    required NotificationControllerGetUnreadCount200ResponseDataBuilder result,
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
  NotificationControllerGetUnreadCount200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotificationControllerGetUnreadCount200ResponseDataBuilder();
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
