// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_read_receipt_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NotificationReadReceiptDto extends NotificationReadReceiptDto {
  @override
  final bool success;
  @override
  final bool read;

  factory _$NotificationReadReceiptDto(
          [void Function(NotificationReadReceiptDtoBuilder)? updates]) =>
      (NotificationReadReceiptDtoBuilder()..update(updates))._build();

  _$NotificationReadReceiptDto._({required this.success, required this.read})
      : super._();
  @override
  NotificationReadReceiptDto rebuild(
          void Function(NotificationReadReceiptDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NotificationReadReceiptDtoBuilder toBuilder() =>
      NotificationReadReceiptDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NotificationReadReceiptDto &&
        success == other.success &&
        read == other.read;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, success.hashCode);
    _$hash = $jc(_$hash, read.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NotificationReadReceiptDto')
          ..add('success', success)
          ..add('read', read))
        .toString();
  }
}

class NotificationReadReceiptDtoBuilder
    implements
        Builder<NotificationReadReceiptDto, NotificationReadReceiptDtoBuilder> {
  _$NotificationReadReceiptDto? _$v;

  bool? _success;
  bool? get success => _$this._success;
  set success(bool? success) => _$this._success = success;

  bool? _read;
  bool? get read => _$this._read;
  set read(bool? read) => _$this._read = read;

  NotificationReadReceiptDtoBuilder() {
    NotificationReadReceiptDto._defaults(this);
  }

  NotificationReadReceiptDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _success = $v.success;
      _read = $v.read;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NotificationReadReceiptDto other) {
    _$v = other as _$NotificationReadReceiptDto;
  }

  @override
  void update(void Function(NotificationReadReceiptDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NotificationReadReceiptDto build() => _build();

  _$NotificationReadReceiptDto _build() {
    final _$result = _$v ??
        _$NotificationReadReceiptDto._(
          success: BuiltValueNullFieldError.checkNotNull(
              success, r'NotificationReadReceiptDto', 'success'),
          read: BuiltValueNullFieldError.checkNotNull(
              read, r'NotificationReadReceiptDto', 'read'),
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
