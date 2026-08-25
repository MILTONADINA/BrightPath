//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/notification_broadcast_controller_notify_grade_release200_response_data.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_broadcast_controller_notify_grade_release200_response.g.dart';

/// NotificationBroadcastControllerNotifyGradeRelease200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class NotificationBroadcastControllerNotifyGradeRelease200Response
    implements
        Built<
          NotificationBroadcastControllerNotifyGradeRelease200Response,
          NotificationBroadcastControllerNotifyGradeRelease200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  NotificationBroadcastControllerNotifyGradeRelease200ResponseData get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  NotificationBroadcastControllerNotifyGradeRelease200Response._();

  factory NotificationBroadcastControllerNotifyGradeRelease200Response([
    void updates(
      NotificationBroadcastControllerNotifyGradeRelease200ResponseBuilder b,
    ),
  ]) = _$NotificationBroadcastControllerNotifyGradeRelease200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    NotificationBroadcastControllerNotifyGradeRelease200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    NotificationBroadcastControllerNotifyGradeRelease200Response
  >
  get serializer =>
      _$NotificationBroadcastControllerNotifyGradeRelease200ResponseSerializer();
}

class _$NotificationBroadcastControllerNotifyGradeRelease200ResponseSerializer
    implements
        PrimitiveSerializer<
          NotificationBroadcastControllerNotifyGradeRelease200Response
        > {
  @override
  final Iterable<Type> types = const [
    NotificationBroadcastControllerNotifyGradeRelease200Response,
    _$NotificationBroadcastControllerNotifyGradeRelease200Response,
  ];

  @override
  final String wireName =
      r'NotificationBroadcastControllerNotifyGradeRelease200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationBroadcastControllerNotifyGradeRelease200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
        NotificationBroadcastControllerNotifyGradeRelease200ResponseData,
      ),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    NotificationBroadcastControllerNotifyGradeRelease200Response object, {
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
    required NotificationBroadcastControllerNotifyGradeRelease200ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NotificationBroadcastControllerNotifyGradeRelease200ResponseData,
                    ),
                  )
                  as NotificationBroadcastControllerNotifyGradeRelease200ResponseData;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NotificationBroadcastControllerNotifyGradeRelease200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        NotificationBroadcastControllerNotifyGradeRelease200ResponseBuilder();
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
