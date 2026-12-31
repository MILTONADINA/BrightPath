// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_inbox_item_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NotificationInboxItemDto extends NotificationInboxItemDto {
  @override
  final String id;
  @override
  final String title;
  @override
  final String message;
  @override
  final String type;
  @override
  final BuiltList<String> channels;
  @override
  final bool read;
  @override
  final DateTime createdAt;
  @override
  final NotificationRouteDto data;

  factory _$NotificationInboxItemDto(
          [void Function(NotificationInboxItemDtoBuilder)? updates]) =>
      (NotificationInboxItemDtoBuilder()..update(updates))._build();

  _$NotificationInboxItemDto._(
      {required this.id,
      required this.title,
      required this.message,
      required this.type,
      required this.channels,
      required this.read,
      required this.createdAt,
      required this.data})
      : super._();
  @override
  NotificationInboxItemDto rebuild(
          void Function(NotificationInboxItemDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NotificationInboxItemDtoBuilder toBuilder() =>
      NotificationInboxItemDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NotificationInboxItemDto &&
        id == other.id &&
        title == other.title &&
        message == other.message &&
        type == other.type &&
        channels == other.channels &&
        read == other.read &&
        createdAt == other.createdAt &&
        data == other.data;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, id.hashCode);
    _$hash = $jc(_$hash, title.hashCode);
    _$hash = $jc(_$hash, message.hashCode);
    _$hash = $jc(_$hash, type.hashCode);
    _$hash = $jc(_$hash, channels.hashCode);
    _$hash = $jc(_$hash, read.hashCode);
    _$hash = $jc(_$hash, createdAt.hashCode);
    _$hash = $jc(_$hash, data.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NotificationInboxItemDto')
          ..add('id', id)
          ..add('title', title)
          ..add('message', message)
          ..add('type', type)
          ..add('channels', channels)
          ..add('read', read)
          ..add('createdAt', createdAt)
          ..add('data', data))
        .toString();
  }
}

class NotificationInboxItemDtoBuilder
    implements
        Builder<NotificationInboxItemDto, NotificationInboxItemDtoBuilder> {
  _$NotificationInboxItemDto? _$v;

  String? _id;
  String? get id => _$this._id;
  set id(String? id) => _$this._id = id;

  String? _title;
  String? get title => _$this._title;
  set title(String? title) => _$this._title = title;

  String? _message;
  String? get message => _$this._message;
  set message(String? message) => _$this._message = message;

  String? _type;
  String? get type => _$this._type;
  set type(String? type) => _$this._type = type;

  ListBuilder<String>? _channels;
  ListBuilder<String> get channels =>
      _$this._channels ??= ListBuilder<String>();
  set channels(ListBuilder<String>? channels) => _$this._channels = channels;

  bool? _read;
  bool? get read => _$this._read;
  set read(bool? read) => _$this._read = read;

  DateTime? _createdAt;
  DateTime? get createdAt => _$this._createdAt;
  set createdAt(DateTime? createdAt) => _$this._createdAt = createdAt;

  NotificationRouteDtoBuilder? _data;
  NotificationRouteDtoBuilder get data =>
      _$this._data ??= NotificationRouteDtoBuilder();
  set data(NotificationRouteDtoBuilder? data) => _$this._data = data;

  NotificationInboxItemDtoBuilder() {
    NotificationInboxItemDto._defaults(this);
  }

  NotificationInboxItemDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _id = $v.id;
      _title = $v.title;
      _message = $v.message;
      _type = $v.type;
      _channels = $v.channels.toBuilder();
      _read = $v.read;
      _createdAt = $v.createdAt;
      _data = $v.data.toBuilder();
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NotificationInboxItemDto other) {
    _$v = other as _$NotificationInboxItemDto;
  }

  @override
  void update(void Function(NotificationInboxItemDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NotificationInboxItemDto build() => _build();

  _$NotificationInboxItemDto _build() {
    _$NotificationInboxItemDto _$result;
    try {
      _$result = _$v ??
          _$NotificationInboxItemDto._(
            id: BuiltValueNullFieldError.checkNotNull(
                id, r'NotificationInboxItemDto', 'id'),
            title: BuiltValueNullFieldError.checkNotNull(
                title, r'NotificationInboxItemDto', 'title'),
            message: BuiltValueNullFieldError.checkNotNull(
                message, r'NotificationInboxItemDto', 'message'),
            type: BuiltValueNullFieldError.checkNotNull(
                type, r'NotificationInboxItemDto', 'type'),
            channels: channels.build(),
            read: BuiltValueNullFieldError.checkNotNull(
                read, r'NotificationInboxItemDto', 'read'),
            createdAt: BuiltValueNullFieldError.checkNotNull(
                createdAt, r'NotificationInboxItemDto', 'createdAt'),
            data: data.build(),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'channels';
        channels.build();

        _$failedField = 'data';
        data.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'NotificationInboxItemDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
