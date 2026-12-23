// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'committed_mark_version_page_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const CommittedMarkVersionPageDtoPaginationEnum
    _$committedMarkVersionPageDtoPaginationEnum_LIVE_KEYSET =
    const CommittedMarkVersionPageDtoPaginationEnum._('LIVE_KEYSET');

CommittedMarkVersionPageDtoPaginationEnum
    _$committedMarkVersionPageDtoPaginationEnumValueOf(String name) {
  switch (name) {
    case 'LIVE_KEYSET':
      return _$committedMarkVersionPageDtoPaginationEnum_LIVE_KEYSET;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<CommittedMarkVersionPageDtoPaginationEnum>
    _$committedMarkVersionPageDtoPaginationEnumValues = BuiltSet<
        CommittedMarkVersionPageDtoPaginationEnum>(const <CommittedMarkVersionPageDtoPaginationEnum>[
  _$committedMarkVersionPageDtoPaginationEnum_LIVE_KEYSET,
]);

const CommittedMarkVersionPageDtoPagingModeEnum
    _$committedMarkVersionPageDtoPagingModeEnum_LIVE_KEYSET =
    const CommittedMarkVersionPageDtoPagingModeEnum._('LIVE_KEYSET');

CommittedMarkVersionPageDtoPagingModeEnum
    _$committedMarkVersionPageDtoPagingModeEnumValueOf(String name) {
  switch (name) {
    case 'LIVE_KEYSET':
      return _$committedMarkVersionPageDtoPagingModeEnum_LIVE_KEYSET;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<CommittedMarkVersionPageDtoPagingModeEnum>
    _$committedMarkVersionPageDtoPagingModeEnumValues = BuiltSet<
        CommittedMarkVersionPageDtoPagingModeEnum>(const <CommittedMarkVersionPageDtoPagingModeEnum>[
  _$committedMarkVersionPageDtoPagingModeEnum_LIVE_KEYSET,
]);

Serializer<CommittedMarkVersionPageDtoPaginationEnum>
    _$committedMarkVersionPageDtoPaginationEnumSerializer =
    _$CommittedMarkVersionPageDtoPaginationEnumSerializer();
Serializer<CommittedMarkVersionPageDtoPagingModeEnum>
    _$committedMarkVersionPageDtoPagingModeEnumSerializer =
    _$CommittedMarkVersionPageDtoPagingModeEnumSerializer();

class _$CommittedMarkVersionPageDtoPaginationEnumSerializer
    implements PrimitiveSerializer<CommittedMarkVersionPageDtoPaginationEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'LIVE_KEYSET': 'LIVE_KEYSET',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'LIVE_KEYSET': 'LIVE_KEYSET',
  };

  @override
  final Iterable<Type> types = const <Type>[
    CommittedMarkVersionPageDtoPaginationEnum
  ];
  @override
  final String wireName = 'CommittedMarkVersionPageDtoPaginationEnum';

  @override
  Object serialize(Serializers serializers,
          CommittedMarkVersionPageDtoPaginationEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  CommittedMarkVersionPageDtoPaginationEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      CommittedMarkVersionPageDtoPaginationEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$CommittedMarkVersionPageDtoPagingModeEnumSerializer
    implements PrimitiveSerializer<CommittedMarkVersionPageDtoPagingModeEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'LIVE_KEYSET': 'LIVE_KEYSET',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'LIVE_KEYSET': 'LIVE_KEYSET',
  };

  @override
  final Iterable<Type> types = const <Type>[
    CommittedMarkVersionPageDtoPagingModeEnum
  ];
  @override
  final String wireName = 'CommittedMarkVersionPageDtoPagingModeEnum';

  @override
  Object serialize(Serializers serializers,
          CommittedMarkVersionPageDtoPagingModeEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  CommittedMarkVersionPageDtoPagingModeEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      CommittedMarkVersionPageDtoPagingModeEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$CommittedMarkVersionPageDto extends CommittedMarkVersionPageDto {
  @override
  final CommittedMarkVersionPageDtoPaginationEnum pagination;
  @override
  final CommittedMarkVersionPageDtoPagingModeEnum pagingMode;
  @override
  final BuiltList<CommittedMarkVersionDto> data;
  @override
  final PageMetaDto meta;

  factory _$CommittedMarkVersionPageDto(
          [void Function(CommittedMarkVersionPageDtoBuilder)? updates]) =>
      (CommittedMarkVersionPageDtoBuilder()..update(updates))._build();

  _$CommittedMarkVersionPageDto._(
      {required this.pagination,
      required this.pagingMode,
      required this.data,
      required this.meta})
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
        pagination == other.pagination &&
        pagingMode == other.pagingMode &&
        data == other.data &&
        meta == other.meta;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, pagination.hashCode);
    _$hash = $jc(_$hash, pagingMode.hashCode);
    _$hash = $jc(_$hash, data.hashCode);
    _$hash = $jc(_$hash, meta.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CommittedMarkVersionPageDto')
          ..add('pagination', pagination)
          ..add('pagingMode', pagingMode)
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

  CommittedMarkVersionPageDtoPaginationEnum? _pagination;
  CommittedMarkVersionPageDtoPaginationEnum? get pagination =>
      _$this._pagination;
  set pagination(CommittedMarkVersionPageDtoPaginationEnum? pagination) =>
      _$this._pagination = pagination;

  CommittedMarkVersionPageDtoPagingModeEnum? _pagingMode;
  CommittedMarkVersionPageDtoPagingModeEnum? get pagingMode =>
      _$this._pagingMode;
  set pagingMode(CommittedMarkVersionPageDtoPagingModeEnum? pagingMode) =>
      _$this._pagingMode = pagingMode;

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
      _pagination = $v.pagination;
      _pagingMode = $v.pagingMode;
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
            pagination: BuiltValueNullFieldError.checkNotNull(
                pagination, r'CommittedMarkVersionPageDto', 'pagination'),
            pagingMode: BuiltValueNullFieldError.checkNotNull(
                pagingMode, r'CommittedMarkVersionPageDto', 'pagingMode'),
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
