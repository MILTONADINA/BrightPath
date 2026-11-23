// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'committed_mark_version_page_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$CommittedMarkVersionPageDto extends CommittedMarkVersionPageDto {
  @override
  final BuiltList<CommittedMarkVersionDto> data;
  @override
  final PageMetaDto meta;

  factory _$CommittedMarkVersionPageDto(
          [void Function(CommittedMarkVersionPageDtoBuilder)? updates]) =>
      (CommittedMarkVersionPageDtoBuilder()..update(updates))._build();

  _$CommittedMarkVersionPageDto._({required this.data, required this.meta})
      : super._();
  @override
  CommittedMarkVersionPageDto rebuild(
          void Function(CommittedMarkVersionPageDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  CommittedMarkVersionPageDtoBuilder toBuilder() =>
      CommittedMarkVersionPageDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is CommittedMarkVersionPageDto &&
        data == other.data &&
        meta == other.meta;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, data.hashCode);
    _$hash = $jc(_$hash, meta.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CommittedMarkVersionPageDto')
          ..add('data', data)
          ..add('meta', meta))
        .toString();
  }
}

class CommittedMarkVersionPageDtoBuilder
    implements
        Builder<CommittedMarkVersionPageDto,
            CommittedMarkVersionPageDtoBuilder> {
  _$CommittedMarkVersionPageDto? _$v;

  ListBuilder<CommittedMarkVersionDto>? _data;
  ListBuilder<CommittedMarkVersionDto> get data =>
      _$this._data ??= ListBuilder<CommittedMarkVersionDto>();
  set data(ListBuilder<CommittedMarkVersionDto>? data) => _$this._data = data;

  PageMetaDtoBuilder? _meta;
  PageMetaDtoBuilder get meta => _$this._meta ??= PageMetaDtoBuilder();
  set meta(PageMetaDtoBuilder? meta) => _$this._meta = meta;

  CommittedMarkVersionPageDtoBuilder() {
    CommittedMarkVersionPageDto._defaults(this);
  }

  CommittedMarkVersionPageDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _data = $v.data.toBuilder();
      _meta = $v.meta.toBuilder();
      _$v = null;
    }
    return this;
  }

  @override
  void replace(CommittedMarkVersionPageDto other) {
    _$v = other as _$CommittedMarkVersionPageDto;
  }

  @override
  void update(void Function(CommittedMarkVersionPageDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  CommittedMarkVersionPageDto build() => _build();

  _$CommittedMarkVersionPageDto _build() {
    _$CommittedMarkVersionPageDto _$result;
    try {
      _$result = _$v ??
          _$CommittedMarkVersionPageDto._(
            data: data.build(),
            meta: meta.build(),
          );
    } catch (_) {
      late String _$failedField;
      try {
        _$failedField = 'data';
        data.build();
        _$failedField = 'meta';
        meta.build();
      } catch (e) {
        throw BuiltValueNestedFieldError(
            r'CommittedMarkVersionPageDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
