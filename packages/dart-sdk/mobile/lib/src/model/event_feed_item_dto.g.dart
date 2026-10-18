// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'event_feed_item_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const EventFeedItemDtoTypeEnum _$eventFeedItemDtoTypeEnum_newNotification =
    const EventFeedItemDtoTypeEnum._('newNotification');
const EventFeedItemDtoTypeEnum _$eventFeedItemDtoTypeEnum_newMessage =
    const EventFeedItemDtoTypeEnum._('newMessage');
const EventFeedItemDtoTypeEnum _$eventFeedItemDtoTypeEnum_attendanceUpdate =
    const EventFeedItemDtoTypeEnum._('attendanceUpdate');
const EventFeedItemDtoTypeEnum _$eventFeedItemDtoTypeEnum_gradePosted =
    const EventFeedItemDtoTypeEnum._('gradePosted');
const EventFeedItemDtoTypeEnum _$eventFeedItemDtoTypeEnum_readReceiptUpdated =
    const EventFeedItemDtoTypeEnum._('readReceiptUpdated');

EventFeedItemDtoTypeEnum _$eventFeedItemDtoTypeEnumValueOf(String name) {
  switch (name) {
    case 'newNotification':
      return _$eventFeedItemDtoTypeEnum_newNotification;
    case 'newMessage':
      return _$eventFeedItemDtoTypeEnum_newMessage;
    case 'attendanceUpdate':
      return _$eventFeedItemDtoTypeEnum_attendanceUpdate;
    case 'gradePosted':
      return _$eventFeedItemDtoTypeEnum_gradePosted;
    case 'readReceiptUpdated':
      return _$eventFeedItemDtoTypeEnum_readReceiptUpdated;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<EventFeedItemDtoTypeEnum> _$eventFeedItemDtoTypeEnumValues =
    BuiltSet<EventFeedItemDtoTypeEnum>(const <EventFeedItemDtoTypeEnum>[
  _$eventFeedItemDtoTypeEnum_newNotification,
  _$eventFeedItemDtoTypeEnum_newMessage,
  _$eventFeedItemDtoTypeEnum_attendanceUpdate,
  _$eventFeedItemDtoTypeEnum_gradePosted,
  _$eventFeedItemDtoTypeEnum_readReceiptUpdated,
]);

Serializer<EventFeedItemDtoTypeEnum> _$eventFeedItemDtoTypeEnumSerializer =
    _$EventFeedItemDtoTypeEnumSerializer();

class _$EventFeedItemDtoTypeEnumSerializer
    implements PrimitiveSerializer<EventFeedItemDtoTypeEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'newNotification': 'new_notification',
    'newMessage': 'new_message',
    'attendanceUpdate': 'attendance_update',
    'gradePosted': 'grade_posted',
    'readReceiptUpdated': 'read_receipt_updated',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'new_notification': 'newNotification',
    'new_message': 'newMessage',
    'attendance_update': 'attendanceUpdate',
    'grade_posted': 'gradePosted',
    'read_receipt_updated': 'readReceiptUpdated',
  };

  @override
  final Iterable<Type> types = const <Type>[EventFeedItemDtoTypeEnum];
  @override
  final String wireName = 'EventFeedItemDtoTypeEnum';

  @override
  Object serialize(Serializers serializers, EventFeedItemDtoTypeEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  EventFeedItemDtoTypeEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      EventFeedItemDtoTypeEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$EventFeedItemDto extends EventFeedItemDto {
  @override
  final String id;
  @override
  final EventFeedItemDtoTypeEnum type;
  @override
  final String entityType;
  @override
  final String entityId;
  @override
  final BuiltMap<String, JsonObject?> payload;
  @override
  final DateTime occurredAt;

  factory _$EventFeedItemDto(
          [void Function(EventFeedItemDtoBuilder)? updates]) =>
      (EventFeedItemDtoBuilder()..update(updates))._build();

  _$EventFeedItemDto._(
      {required this.id,
      required this.type,
      required this.entityType,
      required this.entityId,
      required this.payload,
      required this.occurredAt})
      : super._();
  @override
  EventFeedItemDto rebuild(void Function(EventFeedItemDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  EventFeedItemDtoBuilder toBuilder() =>
      EventFeedItemDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is EventFeedItemDto &&
        id == other.id &&
        type == other.type &&
        entityType == other.entityType &&
        entityId == other.entityId &&
        payload == other.payload &&
        occurredAt == other.occurredAt;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, id.hashCode);
    _$hash = $jc(_$hash, type.hashCode);
    _$hash = $jc(_$hash, entityType.hashCode);
    _$hash = $jc(_$hash, entityId.hashCode);
    _$hash = $jc(_$hash, payload.hashCode);
    _$hash = $jc(_$hash, occurredAt.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'EventFeedItemDto')
          ..add('id', id)
          ..add('type', type)
          ..add('entityType', entityType)
          ..add('entityId', entityId)
          ..add('payload', payload)
          ..add('occurredAt', occurredAt))
        .toString();
  }
}

class EventFeedItemDtoBuilder
    implements Builder<EventFeedItemDto, EventFeedItemDtoBuilder> {
  _$EventFeedItemDto? _$v;

  String? _id;
  String? get id => _$this._id;
  set id(String? id) => _$this._id = id;

  EventFeedItemDtoTypeEnum? _type;
  EventFeedItemDtoTypeEnum? get type => _$this._type;
  set type(EventFeedItemDtoTypeEnum? type) => _$this._type = type;

  String? _entityType;
  String? get entityType => _$this._entityType;
  set entityType(String? entityType) => _$this._entityType = entityType;

  String? _entityId;
  String? get entityId => _$this._entityId;
  set entityId(String? entityId) => _$this._entityId = entityId;

  MapBuilder<String, JsonObject?>? _payload;
  MapBuilder<String, JsonObject?> get payload =>
      _$this._payload ??= MapBuilder<String, JsonObject?>();
  set payload(MapBuilder<String, JsonObject?>? payload) =>
      _$this._payload = payload;

  DateTime? _occurredAt;
  DateTime? get occurredAt => _$this._occurredAt;
  set occurredAt(DateTime? occurredAt) => _$this._occurredAt = occurredAt;

  EventFeedItemDtoBuilder() {
    EventFeedItemDto._defaults(this);
  }

  EventFeedItemDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _id = $v.id;
      _type = $v.type;
      _entityType = $v.entityType;
      _entityId = $v.entityId;
      _payload = $v.payload.toBuilder();
      _occurredAt = $v.occurredAt;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(EventFeedItemDto other) {
    _$v = other as _$EventFeedItemDto;
  }

  @override
  void update(void Function(EventFeedItemDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  EventFeedItemDto build() => _build();

  _$EventFeedItemDto _build() {
    _$EventFeedItemDto _$result;
    try {
      _$result = _$v ??
          _$EventFeedItemDto._(
            id: BuiltValueNullFieldError.checkNotNull(
                id, r'EventFeedItemDto', 'id'),
            type: BuiltValueNullFieldError.checkNotNull(
                type, r'EventFeedItemDto', 'type'),
            entityType: BuiltValueNullFieldError.checkNotNull(
                entityType, r'EventFeedItemDto', 'entityType'),
            entityId: BuiltValueNullFieldError.checkNotNull(
                entityId, r'EventFeedItemDto', 'entityId'),
            payload: payload.build(),
            occurredAt: BuiltValueNullFieldError.checkNotNull(
                occurredAt, r'EventFeedItemDto', 'occurredAt'),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'payload';
        payload.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'EventFeedItemDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
