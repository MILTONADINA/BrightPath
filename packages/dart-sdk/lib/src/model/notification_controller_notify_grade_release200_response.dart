//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_controller_notify_grade_release200_response.g.dart';

/// NotificationControllerNotifyGradeRelease200Response
///
/// Properties:
/// * [notifiedCount] 
@BuiltValue()
abstract class NotificationControllerNotifyGradeRelease200Response implements Built<NotificationControllerNotifyGradeRelease200Response, NotificationControllerNotifyGradeRelease200ResponseBuilder> {
  @BuiltValueField(wireName: r'notifiedCount')
  num? get notifiedCount;

  NotificationControllerNotifyGradeRelease200Response._();

  factory NotificationControllerNotifyGradeRelease200Response([void updates(NotificationControllerNotifyGradeRelease200ResponseBuilder b)]) = _$NotificationControllerNotifyGradeRelease200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NotificationControllerNotifyGradeRelease200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotificationControllerNotifyGradeRelease200Response> get serializer => _$NotificationControllerNotifyGradeRelease200ResponseSerializer();
}

class _$NotificationControllerNotifyGradeRelease200ResponseSerializer implements PrimitiveSerializer<NotificationControllerNotifyGradeRelease200Response> {
  @override
  final Iterable<Type> types = const [NotificationControllerNotifyGradeRelease200Response, _$NotificationControllerNotifyGradeRelease200Response];

  @override
  final String wireName = r'NotificationControllerNotifyGradeRelease200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationControllerNotifyGradeRelease200Response object, {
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
    NotificationControllerNotifyGradeRelease200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required NotificationControllerNotifyGradeRelease200ResponseBuilder result,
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
  NotificationControllerNotifyGradeRelease200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotificationControllerNotifyGradeRelease200ResponseBuilder();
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

