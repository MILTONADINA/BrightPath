// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_inbox_page_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const NotificationInboxPageDtoPaginationEnum
    _$notificationInboxPageDtoPaginationEnum_LIVE_KEYSET =
    const NotificationInboxPageDtoPaginationEnum._('LIVE_KEYSET');

NotificationInboxPageDtoPaginationEnum
    _$notificationInboxPageDtoPaginationEnumValueOf(String name) {
  switch (name) {
    case 'LIVE_KEYSET':
      return _$notificationInboxPageDtoPaginationEnum_LIVE_KEYSET;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<NotificationInboxPageDtoPaginationEnum>
    _$notificationInboxPageDtoPaginationEnumValues = BuiltSet<
        NotificationInboxPageDtoPaginationEnum>(const <NotificationInboxPageDtoPaginationEnum>[
  _$notificationInboxPageDtoPaginationEnum_LIVE_KEYSET,
]);

Serializer<NotificationInboxPageDtoPaginationEnum>
    _$notificationInboxPageDtoPaginationEnumSerializer =
    _$NotificationInboxPageDtoPaginationEnumSerializer();

class _$NotificationInboxPageDtoPaginationEnumSerializer
    implements PrimitiveSerializer<NotificationInboxPageDtoPaginationEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'LIVE_KEYSET': 'LIVE_KEYSET',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'LIVE_KEYSET': 'LIVE_KEYSET',
  };

  @override
  final Iterable<Type> types = const <Type>[
    NotificationInboxPageDtoPaginationEnum
  ];
  @override
  final String wireName = 'NotificationInboxPageDtoPaginationEnum';

  @override
  Object serialize(Serializers serializers,
          NotificationInboxPageDtoPaginationEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  NotificationInboxPageDtoPaginationEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      NotificationInboxPageDtoPaginationEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$NotificationInboxPageDto extends NotificationInboxPageDto {
  @override
  final BuiltList<NotificationInboxItemDto> data;
  @override
  final NotificationInboxMetaDto meta;
  @override
  final NotificationInboxPageDtoPaginationEnum pagination;

  factory _$NotificationInboxPageDto(
          [void Function(NotificationInboxPageDtoBuilder)? updates]) =>
      (NotificationInboxPageDtoBuilder()..update(updates))._build();

  _$NotificationInboxPageDto._(
      {required this.data, required this.meta, required this.pagination})
      : super._();
  @override
  NotificationInboxPageDto rebuild(
          void Function(NotificationInboxPageDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NotificationInboxPageDtoBuilder toBuilder() =>
      NotificationInboxPageDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NotificationInboxPageDto &&
        data == other.data &&
        meta == other.meta &&
        pagination == other.pagination;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, data.hashCode);
    _$hash = $jc(_$hash, meta.hashCode);
    _$hash = $jc(_$hash, pagination.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NotificationInboxPageDto')
          ..add('data', data)
          ..add('meta', meta)
          ..add('pagination', pagination))
        .toString();
  }
}

class NotificationInboxPageDtoBuilder
    implements
        Builder<NotificationInboxPageDto, NotificationInboxPageDtoBuilder> {
  _$NotificationInboxPageDto? _$v;

  ListBuilder<NotificationInboxItemDto>? _data;
  ListBuilder<NotificationInboxItemDto> get data =>
      _$this._data ??= ListBuilder<NotificationInboxItemDto>();
  set data(ListBuilder<NotificationInboxItemDto>? data) => _$this._data = data;

  NotificationInboxMetaDtoBuilder? _meta;
  NotificationInboxMetaDtoBuilder get meta =>
      _$this._meta ??= NotificationInboxMetaDtoBuilder();
  set meta(NotificationInboxMetaDtoBuilder? meta) => _$this._meta = meta;

  NotificationInboxPageDtoPaginationEnum? _pagination;
  NotificationInboxPageDtoPaginationEnum? get pagination => _$this._pagination;
  set pagination(NotificationInboxPageDtoPaginationEnum? pagination) =>
      _$this._pagination = pagination;

  NotificationInboxPageDtoBuilder() {
    NotificationInboxPageDto._defaults(this);
  }

  NotificationInboxPageDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _data = $v.data.toBuilder();
      _meta = $v.meta.toBuilder();
      _pagination = $v.pagination;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NotificationInboxPageDto other) {
    _$v = other as _$NotificationInboxPageDto;
  }

  @override
  void update(void Function(NotificationInboxPageDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NotificationInboxPageDto build() => _build();

  _$NotificationInboxPageDto _build() {
    _$NotificationInboxPageDto _$result;
    try {
      _$result = _$v ??
          _$NotificationInboxPageDto._(
            data: data.build(),
            meta: meta.build(),
            pagination: BuiltValueNullFieldError.checkNotNull(
                pagination, r'NotificationInboxPageDto', 'pagination'),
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
            r'NotificationInboxPageDto', _$failedField, e.toString());
      }
      rethrow;
    }
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
