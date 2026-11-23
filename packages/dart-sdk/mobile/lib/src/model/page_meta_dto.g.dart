// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'page_meta_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$PageMetaDto extends PageMetaDto {
  @override
  final num limit;
  @override
  final bool hasMore;
  @override
  final String? nextCursor;

  factory _$PageMetaDto([void Function(PageMetaDtoBuilder)? updates]) =>
      (PageMetaDtoBuilder()..update(updates))._build();

  _$PageMetaDto._({required this.limit, required this.hasMore, this.nextCursor})
      : super._();
  @override
  PageMetaDto rebuild(void Function(PageMetaDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  PageMetaDtoBuilder toBuilder() => PageMetaDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is PageMetaDto &&
        limit == other.limit &&
        hasMore == other.hasMore &&
        nextCursor == other.nextCursor;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, limit.hashCode);
    _$hash = $jc(_$hash, hasMore.hashCode);
    _$hash = $jc(_$hash, nextCursor.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'PageMetaDto')
          ..add('limit', limit)
          ..add('hasMore', hasMore)
          ..add('nextCursor', nextCursor))
        .toString();
  }
}

class PageMetaDtoBuilder implements Builder<PageMetaDto, PageMetaDtoBuilder> {
  _$PageMetaDto? _$v;

  num? _limit;
  num? get limit => _$this._limit;
  set limit(num? limit) => _$this._limit = limit;

  bool? _hasMore;
  bool? get hasMore => _$this._hasMore;
  set hasMore(bool? hasMore) => _$this._hasMore = hasMore;

  String? _nextCursor;
  String? get nextCursor => _$this._nextCursor;
  set nextCursor(String? nextCursor) => _$this._nextCursor = nextCursor;

  PageMetaDtoBuilder() {
    PageMetaDto._defaults(this);
  }

  PageMetaDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _limit = $v.limit;
      _hasMore = $v.hasMore;
      _nextCursor = $v.nextCursor;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(PageMetaDto other) {
    _$v = other as _$PageMetaDto;
  }

  @override
  void update(void Function(PageMetaDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  PageMetaDto build() => _build();

  _$PageMetaDto _build() {
    final _$result = _$v ??
        _$PageMetaDto._(
          limit: BuiltValueNullFieldError.checkNotNull(
              limit, r'PageMetaDto', 'limit'),
          hasMore: BuiltValueNullFieldError.checkNotNull(
              hasMore, r'PageMetaDto', 'hasMore'),
          nextCursor: nextCursor,
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
