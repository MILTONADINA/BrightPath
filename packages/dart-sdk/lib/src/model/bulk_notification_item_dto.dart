//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_notification_item_dto.g.dart';

/// BulkNotificationItemDto
///
/// Properties:
/// * [tenantId] - Tenant ID
/// * [userId] - Recipient user ID
/// * [title] - Notification title
/// * [message] - Notification message body
/// * [type] - Notification type
/// * [metadata] - Additional metadata (e.g., link, entity_id)
@BuiltValue()
abstract class BulkNotificationItemDto
    implements Built<BulkNotificationItemDto, BulkNotificationItemDtoBuilder> {
  /// Tenant ID
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Recipient user ID
  @BuiltValueField(wireName: r'user_id')
  String get userId;

  /// Notification title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Notification message body
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Notification type
  @BuiltValueField(wireName: r'type')
  BulkNotificationItemDtoTypeEnum? get type;
  // enum typeEnum {  info,  warning,  error,  success,  };

  /// Additional metadata (e.g., link, entity_id)
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  BulkNotificationItemDto._();

  factory BulkNotificationItemDto([
    void updates(BulkNotificationItemDtoBuilder b),
  ]) = _$BulkNotificationItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkNotificationItemDtoBuilder b) =>
      b..type = BulkNotificationItemDtoTypeEnum.valueOf('info');

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkNotificationItemDto> get serializer =>
      _$BulkNotificationItemDtoSerializer();
}

class _$BulkNotificationItemDtoSerializer
    implements PrimitiveSerializer<BulkNotificationItemDto> {
  @override
  final Iterable<Type> types = const [
    BulkNotificationItemDto,
    _$BulkNotificationItemDto,
  ];

  @override
  final String wireName = r'BulkNotificationItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkNotificationItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(BulkNotificationItemDtoTypeEnum),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkNotificationItemDto object, {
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
    required BulkNotificationItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BulkNotificationItemDtoTypeEnum,
                    ),
                  )
                  as BulkNotificationItemDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkNotificationItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkNotificationItemDtoBuilder();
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

class BulkNotificationItemDtoTypeEnum extends EnumClass {
  /// Notification type
  @BuiltValueEnumConst(wireName: r'info')
  static const BulkNotificationItemDtoTypeEnum info =
      _$bulkNotificationItemDtoTypeEnum_info;

  /// Notification type
  @BuiltValueEnumConst(wireName: r'warning')
  static const BulkNotificationItemDtoTypeEnum warning =
      _$bulkNotificationItemDtoTypeEnum_warning;

  /// Notification type
  @BuiltValueEnumConst(wireName: r'error')
  static const BulkNotificationItemDtoTypeEnum error =
      _$bulkNotificationItemDtoTypeEnum_error;

  /// Notification type
  @BuiltValueEnumConst(wireName: r'success')
  static const BulkNotificationItemDtoTypeEnum success =
      _$bulkNotificationItemDtoTypeEnum_success;

  static Serializer<BulkNotificationItemDtoTypeEnum> get serializer =>
      _$bulkNotificationItemDtoTypeEnumSerializer;

  const BulkNotificationItemDtoTypeEnum._(String name) : super(name);

  static BuiltSet<BulkNotificationItemDtoTypeEnum> get values =>
      _$bulkNotificationItemDtoTypeEnumValues;
  static BulkNotificationItemDtoTypeEnum valueOf(String name) =>
      _$bulkNotificationItemDtoTypeEnumValueOf(name);
}
