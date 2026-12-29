// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_unread_count_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NotificationUnreadCountDto extends NotificationUnreadCountDto {
  @override
  final num count;

  factory _$NotificationUnreadCountDto(
          [void Function(NotificationUnreadCountDtoBuilder)? updates]) =>
      (NotificationUnreadCountDtoBuilder()..update(updates))._build();

  _$NotificationUnreadCountDto._({required this.count}) : super._();
  @override
  NotificationUnreadCountDto rebuild(
          void Function(NotificationUnreadCountDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NotificationUnreadCountDtoBuilder toBuilder() =>
      NotificationUnreadCountDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NotificationUnreadCountDto && count == other.count;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, count.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NotificationUnreadCountDto')
          ..add('count', count))
        .toString();
  }
}

class NotificationUnreadCountDtoBuilder
    implements
        Builder<NotificationUnreadCountDto, NotificationUnreadCountDtoBuilder> {
  _$NotificationUnreadCountDto? _$v;

  num? _count;
  num? get count => _$this._count;
  set count(num? count) => _$this._count = count;

  NotificationUnreadCountDtoBuilder() {
    NotificationUnreadCountDto._defaults(this);
  }

  NotificationUnreadCountDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _count = $v.count;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NotificationUnreadCountDto other) {
    _$v = other as _$NotificationUnreadCountDto;
  }

  @override
  void update(void Function(NotificationUnreadCountDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NotificationUnreadCountDto build() => _build();

  _$NotificationUnreadCountDto _build() {
    final _$result = _$v ??
        _$NotificationUnreadCountDto._(
          count: BuiltValueNullFieldError.checkNotNull(
              count, r'NotificationUnreadCountDto', 'count'),
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
