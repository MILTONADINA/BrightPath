//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_broadcast_controller_notify_grade_release200_response_data.g.dart';

/// NotificationBroadcastControllerNotifyGradeRelease200ResponseData
///
/// Properties:
/// * [notifiedCount]
@BuiltValue()
abstract class NotificationBroadcastControllerNotifyGradeRelease200ResponseData
    implements
        Built<NotificationBroadcastControllerNotifyGradeRelease200ResponseData,
            NotificationBroadcastControllerNotifyGradeRelease200ResponseDataBuilder> {
  @BuiltValueField(wireName: r'notifiedCount')
  num? get notifiedCount;

  NotificationBroadcastControllerNotifyGradeRelease200ResponseData._();

  factory NotificationBroadcastControllerNotifyGradeRelease200ResponseData(
          [void updates(
              NotificationBroadcastControllerNotifyGradeRelease200ResponseDataBuilder
                  b)]) =
      _$NotificationBroadcastControllerNotifyGradeRelease200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          NotificationBroadcastControllerNotifyGradeRelease200ResponseDataBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          NotificationBroadcastControllerNotifyGradeRelease200ResponseData>
      get serializer =>
          _$NotificationBroadcastControllerNotifyGradeRelease200ResponseDataSerializer();
}

class _$NotificationBroadcastControllerNotifyGradeRelease200ResponseDataSerializer
    implements
        PrimitiveSerializer<
            NotificationBroadcastControllerNotifyGradeRelease200ResponseData> {
  @override
  final Iterable<Type> types = const [
    NotificationBroadcastControllerNotifyGradeRelease200ResponseData,
    _$NotificationBroadcastControllerNotifyGradeRelease200ResponseData
  ];

  @override
  final String wireName =
      r'NotificationBroadcastControllerNotifyGradeRelease200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationBroadcastControllerNotifyGradeRelease200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.notifiedCount != null) {
      yield r'notifiedCount';
      yield serializers.serialize(
        object.notifiedCount,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    NotificationBroadcastControllerNotifyGradeRelease200ResponseData object, {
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
    required NotificationBroadcastControllerNotifyGradeRelease200ResponseDataBuilder
        result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'notifiedCount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.notifiedCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NotificationBroadcastControllerNotifyGradeRelease200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        NotificationBroadcastControllerNotifyGradeRelease200ResponseDataBuilder();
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
