//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_controller_get_unread_count200_response.g.dart';

/// NotificationControllerGetUnreadCount200Response
///
/// Properties:
/// * [count] 
@BuiltValue()
abstract class NotificationControllerGetUnreadCount200Response implements Built<NotificationControllerGetUnreadCount200Response, NotificationControllerGetUnreadCount200ResponseBuilder> {
  @BuiltValueField(wireName: r'count')
  num? get count;

  NotificationControllerGetUnreadCount200Response._();

  factory NotificationControllerGetUnreadCount200Response([void updates(NotificationControllerGetUnreadCount200ResponseBuilder b)]) = _$NotificationControllerGetUnreadCount200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NotificationControllerGetUnreadCount200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotificationControllerGetUnreadCount200Response> get serializer => _$NotificationControllerGetUnreadCount200ResponseSerializer();
}

class _$NotificationControllerGetUnreadCount200ResponseSerializer implements PrimitiveSerializer<NotificationControllerGetUnreadCount200Response> {
  @override
  final Iterable<Type> types = const [NotificationControllerGetUnreadCount200Response, _$NotificationControllerGetUnreadCount200Response];

  @override
  final String wireName = r'NotificationControllerGetUnreadCount200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationControllerGetUnreadCount200Response object, {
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
    NotificationControllerGetUnreadCount200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required NotificationControllerGetUnreadCount200ResponseBuilder result,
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
  NotificationControllerGetUnreadCount200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotificationControllerGetUnreadCount200ResponseBuilder();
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

