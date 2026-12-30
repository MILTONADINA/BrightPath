// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_inbox_meta_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NotificationInboxMetaDto extends NotificationInboxMetaDto {
  @override
  final int total;
  @override
  final int limit;
  @override
  final bool hasMore;
  @override
  final String? nextCursor;

  factory _$NotificationInboxMetaDto(
          [void Function(NotificationInboxMetaDtoBuilder)? updates]) =>
      (NotificationInboxMetaDtoBuilder()..update(updates))._build();

  _$NotificationInboxMetaDto._(
      {required this.total,
      required this.limit,
      required this.hasMore,
      this.nextCursor})
      : super._();
  @override
  NotificationInboxMetaDto rebuild(
          void Function(NotificationInboxMetaDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NotificationInboxMetaDtoBuilder toBuilder() =>
      NotificationInboxMetaDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NotificationInboxMetaDto &&
        total == other.total &&
        limit == other.limit &&
        hasMore == other.hasMore &&
        nextCursor == other.nextCursor;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, total.hashCode);
    _$hash = $jc(_$hash, limit.hashCode);
    _$hash = $jc(_$hash, hasMore.hashCode);
    _$hash = $jc(_$hash, nextCursor.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NotificationInboxMetaDto')
          ..add('total', total)
          ..add('limit', limit)
          ..add('hasMore', hasMore)
          ..add('nextCursor', nextCursor))
        .toString();
  }
}

class NotificationInboxMetaDtoBuilder
    implements
        Builder<NotificationInboxMetaDto, NotificationInboxMetaDtoBuilder> {
  _$NotificationInboxMetaDto? _$v;

  int? _total;
  int? get total => _$this._total;
  set total(int? total) => _$this._total = total;

  int? _limit;
  int? get limit => _$this._limit;
  set limit(int? limit) => _$this._limit = limit;

  bool? _hasMore;
  bool? get hasMore => _$this._hasMore;
  set hasMore(bool? hasMore) => _$this._hasMore = hasMore;

  String? _nextCursor;
  String? get nextCursor => _$this._nextCursor;
  set nextCursor(String? nextCursor) => _$this._nextCursor = nextCursor;

  NotificationInboxMetaDtoBuilder() {
    NotificationInboxMetaDto._defaults(this);
  }

  NotificationInboxMetaDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _total = $v.total;
      _limit = $v.limit;
      _hasMore = $v.hasMore;
      _nextCursor = $v.nextCursor;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NotificationInboxMetaDto other) {
    _$v = other as _$NotificationInboxMetaDto;
  }

  @override
  void update(void Function(NotificationInboxMetaDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NotificationInboxMetaDto build() => _build();

  _$NotificationInboxMetaDto _build() {
    final _$result = _$v ??
        _$NotificationInboxMetaDto._(
          total: BuiltValueNullFieldError.checkNotNull(
              total, r'NotificationInboxMetaDto', 'total'),
          limit: BuiltValueNullFieldError.checkNotNull(
              limit, r'NotificationInboxMetaDto', 'limit'),
          hasMore: BuiltValueNullFieldError.checkNotNull(
              hasMore, r'NotificationInboxMetaDto', 'hasMore'),
          nextCursor: nextCursor,
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
