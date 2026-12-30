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

part 'notification_read_receipt_dto.g.dart';

/// NotificationReadReceiptDto
///
/// Properties:
/// * [success] - The request was handled
/// * [read] - True only when the caller's own notification is now read
@BuiltValue()
abstract class NotificationReadReceiptDto
    implements
        Built<NotificationReadReceiptDto, NotificationReadReceiptDtoBuilder> {
  /// The request was handled
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// True only when the caller's own notification is now read
  @BuiltValueField(wireName: r'read')
  bool get read;

  NotificationReadReceiptDto._();

  factory NotificationReadReceiptDto(
          [void updates(NotificationReadReceiptDtoBuilder b)]) =
      _$NotificationReadReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NotificationReadReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotificationReadReceiptDto> get serializer =>
      _$NotificationReadReceiptDtoSerializer();
}

class _$NotificationReadReceiptDtoSerializer
    implements PrimitiveSerializer<NotificationReadReceiptDto> {
  @override
  final Iterable<Type> types = const [
    NotificationReadReceiptDto,
    _$NotificationReadReceiptDto
  ];

  @override
  final String wireName = r'NotificationReadReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationReadReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'read';
    yield serializers.serialize(
      object.read,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NotificationReadReceiptDto object, {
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
    required NotificationReadReceiptDtoBuilder result,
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
        case r'read':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.read = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NotificationReadReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotificationReadReceiptDtoBuilder();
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
