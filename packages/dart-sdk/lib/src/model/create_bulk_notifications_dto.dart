//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bulk_notification_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_bulk_notifications_dto.g.dart';

/// CreateBulkNotificationsDto
///
/// Properties:
/// * [notifications] - Array of notifications to send
@BuiltValue()
abstract class CreateBulkNotificationsDto
    implements
        Built<CreateBulkNotificationsDto, CreateBulkNotificationsDtoBuilder> {
  /// Array of notifications to send
  @BuiltValueField(wireName: r'notifications')
  BuiltList<BulkNotificationItemDto> get notifications;

  CreateBulkNotificationsDto._();

  factory CreateBulkNotificationsDto([
    void updates(CreateBulkNotificationsDtoBuilder b),
  ]) = _$CreateBulkNotificationsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateBulkNotificationsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateBulkNotificationsDto> get serializer =>
      _$CreateBulkNotificationsDtoSerializer();
}

class _$CreateBulkNotificationsDtoSerializer
    implements PrimitiveSerializer<CreateBulkNotificationsDto> {
  @override
  final Iterable<Type> types = const [
    CreateBulkNotificationsDto,
    _$CreateBulkNotificationsDto,
  ];

  @override
  final String wireName = r'CreateBulkNotificationsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateBulkNotificationsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'notifications';
    yield serializers.serialize(
      object.notifications,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkNotificationItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateBulkNotificationsDto object, {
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
    required CreateBulkNotificationsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'notifications':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BulkNotificationItemDto),
                    ]),
                  )
                  as BuiltList<BulkNotificationItemDto>;
          result.notifications.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateBulkNotificationsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateBulkNotificationsDtoBuilder();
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
