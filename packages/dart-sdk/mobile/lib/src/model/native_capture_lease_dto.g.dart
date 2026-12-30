// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'native_capture_lease_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

const NativeCaptureLeaseDtoStateEnum _$nativeCaptureLeaseDtoStateEnum_active =
    const NativeCaptureLeaseDtoStateEnum._('active');
const NativeCaptureLeaseDtoStateEnum
    _$nativeCaptureLeaseDtoStateEnum_unavailable =
    const NativeCaptureLeaseDtoStateEnum._('unavailable');

NativeCaptureLeaseDtoStateEnum _$nativeCaptureLeaseDtoStateEnumValueOf(
    String name) {
  switch (name) {
    case 'active':
      return _$nativeCaptureLeaseDtoStateEnum_active;
    case 'unavailable':
      return _$nativeCaptureLeaseDtoStateEnum_unavailable;
    default:
      throw ArgumentError(name);
  }
}

final BuiltSet<NativeCaptureLeaseDtoStateEnum>
    _$nativeCaptureLeaseDtoStateEnumValues = BuiltSet<
        NativeCaptureLeaseDtoStateEnum>(const <NativeCaptureLeaseDtoStateEnum>[
  _$nativeCaptureLeaseDtoStateEnum_active,
  _$nativeCaptureLeaseDtoStateEnum_unavailable,
]);

Serializer<NativeCaptureLeaseDtoStateEnum>
    _$nativeCaptureLeaseDtoStateEnumSerializer =
    _$NativeCaptureLeaseDtoStateEnumSerializer();

class _$NativeCaptureLeaseDtoStateEnumSerializer
    implements PrimitiveSerializer<NativeCaptureLeaseDtoStateEnum> {
  static const Map<String, Object> _toWire = const <String, Object>{
    'active': 'active',
    'unavailable': 'unavailable',
  };
  static const Map<Object, String> _fromWire = const <Object, String>{
    'active': 'active',
    'unavailable': 'unavailable',
  };

  @override
  final Iterable<Type> types = const <Type>[NativeCaptureLeaseDtoStateEnum];
  @override
  final String wireName = 'NativeCaptureLeaseDtoStateEnum';

  @override
  Object serialize(
          Serializers serializers, NativeCaptureLeaseDtoStateEnum object,
          {FullType specifiedType = FullType.unspecified}) =>
      _toWire[object.name] ?? object.name;

  @override
  NativeCaptureLeaseDtoStateEnum deserialize(
          Serializers serializers, Object serialized,
          {FullType specifiedType = FullType.unspecified}) =>
      NativeCaptureLeaseDtoStateEnum.valueOf(
          _fromWire[serialized] ?? (serialized is String ? serialized : ''));
}

class _$NativeCaptureLeaseDto extends NativeCaptureLeaseDto {
  @override
  final String leaseId;
  @override
  final NativeCaptureLeaseDtoStateEnum state;
  @override
  final String principalId;
  @override
  final String? tenantId;
  @override
  final String? schoolId;
  @override
  final String? generation;
  @override
  final DateTime issuedAt;
  @override
  final DateTime? expiresAt;

  factory _$NativeCaptureLeaseDto(
          [void Function(NativeCaptureLeaseDtoBuilder)? updates]) =>
      (NativeCaptureLeaseDtoBuilder()..update(updates))._build();

  _$NativeCaptureLeaseDto._(
      {required this.leaseId,
      required this.state,
      required this.principalId,
      this.tenantId,
      this.schoolId,
      this.generation,
      required this.issuedAt,
      this.expiresAt})
      : super._();
  @override
  NativeCaptureLeaseDto rebuild(
          void Function(NativeCaptureLeaseDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NativeCaptureLeaseDtoBuilder toBuilder() =>
      NativeCaptureLeaseDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NativeCaptureLeaseDto &&
        leaseId == other.leaseId &&
        state == other.state &&
        principalId == other.principalId &&
        tenantId == other.tenantId &&
        schoolId == other.schoolId &&
        generation == other.generation &&
        issuedAt == other.issuedAt &&
        expiresAt == other.expiresAt;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, leaseId.hashCode);
    _$hash = $jc(_$hash, state.hashCode);
    _$hash = $jc(_$hash, principalId.hashCode);
    _$hash = $jc(_$hash, tenantId.hashCode);
    _$hash = $jc(_$hash, schoolId.hashCode);
    _$hash = $jc(_$hash, generation.hashCode);
    _$hash = $jc(_$hash, issuedAt.hashCode);
    _$hash = $jc(_$hash, expiresAt.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NativeCaptureLeaseDto')
          ..add('leaseId', leaseId)
          ..add('state', state)
          ..add('principalId', principalId)
          ..add('tenantId', tenantId)
          ..add('schoolId', schoolId)
          ..add('generation', generation)
          ..add('issuedAt', issuedAt)
          ..add('expiresAt', expiresAt))
        .toString();
  }
}

class NativeCaptureLeaseDtoBuilder
    implements Builder<NativeCaptureLeaseDto, NativeCaptureLeaseDtoBuilder> {
  _$NativeCaptureLeaseDto? _$v;

  String? _leaseId;
  String? get leaseId => _$this._leaseId;
  set leaseId(String? leaseId) => _$this._leaseId = leaseId;

  NativeCaptureLeaseDtoStateEnum? _state;
  NativeCaptureLeaseDtoStateEnum? get state => _$this._state;
  set state(NativeCaptureLeaseDtoStateEnum? state) => _$this._state = state;

  String? _principalId;
  String? get principalId => _$this._principalId;
  set principalId(String? principalId) => _$this._principalId = principalId;

  String? _tenantId;
  String? get tenantId => _$this._tenantId;
  set tenantId(String? tenantId) => _$this._tenantId = tenantId;

  String? _schoolId;
  String? get schoolId => _$this._schoolId;
  set schoolId(String? schoolId) => _$this._schoolId = schoolId;

  String? _generation;
  String? get generation => _$this._generation;
  set generation(String? generation) => _$this._generation = generation;

  DateTime? _issuedAt;
  DateTime? get issuedAt => _$this._issuedAt;
  set issuedAt(DateTime? issuedAt) => _$this._issuedAt = issuedAt;

  DateTime? _expiresAt;
  DateTime? get expiresAt => _$this._expiresAt;
  set expiresAt(DateTime? expiresAt) => _$this._expiresAt = expiresAt;

  NativeCaptureLeaseDtoBuilder() {
    NativeCaptureLeaseDto._defaults(this);
  }

  NativeCaptureLeaseDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _leaseId = $v.leaseId;
      _state = $v.state;
      _principalId = $v.principalId;
      _tenantId = $v.tenantId;
      _schoolId = $v.schoolId;
      _generation = $v.generation;
      _issuedAt = $v.issuedAt;
      _expiresAt = $v.expiresAt;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NativeCaptureLeaseDto other) {
    _$v = other as _$NativeCaptureLeaseDto;
  }

  @override
  void update(void Function(NativeCaptureLeaseDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NativeCaptureLeaseDto build() => _build();

  _$NativeCaptureLeaseDto _build() {
    final _$result = _$v ??
        _$NativeCaptureLeaseDto._(
          leaseId: BuiltValueNullFieldError.checkNotNull(
              leaseId, r'NativeCaptureLeaseDto', 'leaseId'),
          state: BuiltValueNullFieldError.checkNotNull(
              state, r'NativeCaptureLeaseDto', 'state'),
          principalId: BuiltValueNullFieldError.checkNotNull(
              principalId, r'NativeCaptureLeaseDto', 'principalId'),
          tenantId: tenantId,
          schoolId: schoolId,
          generation: generation,
          issuedAt: BuiltValueNullFieldError.checkNotNull(
              issuedAt, r'NativeCaptureLeaseDto', 'issuedAt'),
          expiresAt: expiresAt,
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
