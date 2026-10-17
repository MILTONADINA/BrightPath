// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bright_path_response_meta.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$BrightPathResponseMeta extends BrightPathResponseMeta {
  @override
  final int? total;
  @override
  final int? count;
  @override
  final int? page;
  @override
  final int? limit;
  @override
  final DateTime? timestamp;

  factory _$BrightPathResponseMeta(
          [void Function(BrightPathResponseMetaBuilder)? updates]) =>
      (BrightPathResponseMetaBuilder()..update(updates))._build();

  _$BrightPathResponseMeta._(
      {this.total, this.count, this.page, this.limit, this.timestamp})
      : super._();
  @override
  BrightPathResponseMeta rebuild(
          void Function(BrightPathResponseMetaBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  BrightPathResponseMetaBuilder toBuilder() =>
      BrightPathResponseMetaBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is BrightPathResponseMeta &&
        total == other.total &&
        count == other.count &&
        page == other.page &&
        limit == other.limit &&
        timestamp == other.timestamp;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, total.hashCode);
    _$hash = $jc(_$hash, count.hashCode);
    _$hash = $jc(_$hash, page.hashCode);
    _$hash = $jc(_$hash, limit.hashCode);
    _$hash = $jc(_$hash, timestamp.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'BrightPathResponseMeta')
          ..add('total', total)
          ..add('count', count)
          ..add('page', page)
          ..add('limit', limit)
          ..add('timestamp', timestamp))
        .toString();
  }
}

class BrightPathResponseMetaBuilder
    implements Builder<BrightPathResponseMeta, BrightPathResponseMetaBuilder> {
  _$BrightPathResponseMeta? _$v;

  int? _total;
  int? get total => _$this._total;
  set total(int? total) => _$this._total = total;

  int? _count;
  int? get count => _$this._count;
  set count(int? count) => _$this._count = count;

  int? _page;
  int? get page => _$this._page;
  set page(int? page) => _$this._page = page;

  int? _limit;
  int? get limit => _$this._limit;
  set limit(int? limit) => _$this._limit = limit;

  DateTime? _timestamp;
  DateTime? get timestamp => _$this._timestamp;
  set timestamp(DateTime? timestamp) => _$this._timestamp = timestamp;

  BrightPathResponseMetaBuilder() {
    BrightPathResponseMeta._defaults(this);
  }

  BrightPathResponseMetaBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _total = $v.total;
      _count = $v.count;
      _page = $v.page;
      _limit = $v.limit;
      _timestamp = $v.timestamp;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(BrightPathResponseMeta other) {
    _$v = other as _$BrightPathResponseMeta;
  }

  @override
  void update(void Function(BrightPathResponseMetaBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  BrightPathResponseMeta build() => _build();

  _$BrightPathResponseMeta _build() {
    final _$result = _$v ??
        _$BrightPathResponseMeta._(
          total: total,
          count: count,
          page: page,
          limit: limit,
          timestamp: timestamp,
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
