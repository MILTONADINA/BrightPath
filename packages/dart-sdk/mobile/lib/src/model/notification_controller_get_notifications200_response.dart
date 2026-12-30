//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:brightpath_mobile_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_mobile_api/src/model/notification_inbox_page_dto.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_controller_get_notifications200_response.g.dart';

/// NotificationControllerGetNotifications200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class NotificationControllerGetNotifications200Response
    implements
        Built<NotificationControllerGetNotifications200Response,
            NotificationControllerGetNotifications200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  NotificationInboxPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  NotificationControllerGetNotifications200Response._();

  factory NotificationControllerGetNotifications200Response(
          [void updates(
              NotificationControllerGetNotifications200ResponseBuilder b)]) =
      _$NotificationControllerGetNotifications200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          NotificationControllerGetNotifications200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotificationControllerGetNotifications200Response>
      get serializer =>
          _$NotificationControllerGetNotifications200ResponseSerializer();
}

class _$NotificationControllerGetNotifications200ResponseSerializer
    implements
        PrimitiveSerializer<NotificationControllerGetNotifications200Response> {
  @override
  final Iterable<Type> types = const [
    NotificationControllerGetNotifications200Response,
    _$NotificationControllerGetNotifications200Response
  ];

  @override
  final String wireName = r'NotificationControllerGetNotifications200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationControllerGetNotifications200Response object, {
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
      specifiedType: const FullType(NotificationInboxPageDto),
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
    NotificationControllerGetNotifications200Response object, {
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
    required NotificationControllerGetNotifications200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(NotificationInboxPageDto),
          ) as NotificationInboxPageDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  NotificationControllerGetNotifications200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotificationControllerGetNotifications200ResponseBuilder();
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
