// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_route_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$NotificationRouteDto extends NotificationRouteDto {
  @override
  final String? route;
  @override
  final String? type;
  @override
  final String? category;
  @override
  final String? id;

  factory _$NotificationRouteDto(
          [void Function(NotificationRouteDtoBuilder)? updates]) =>
      (NotificationRouteDtoBuilder()..update(updates))._build();

  _$NotificationRouteDto._({this.route, this.type, this.category, this.id})
      : super._();
  @override
  NotificationRouteDto rebuild(
          void Function(NotificationRouteDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  NotificationRouteDtoBuilder toBuilder() =>
      NotificationRouteDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is NotificationRouteDto &&
        route == other.route &&
        type == other.type &&
        category == other.category &&
        id == other.id;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, route.hashCode);
    _$hash = $jc(_$hash, type.hashCode);
    _$hash = $jc(_$hash, category.hashCode);
    _$hash = $jc(_$hash, id.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'NotificationRouteDto')
          ..add('route', route)
          ..add('type', type)
          ..add('category', category)
          ..add('id', id))
        .toString();
  }
}

class NotificationRouteDtoBuilder
    implements Builder<NotificationRouteDto, NotificationRouteDtoBuilder> {
  _$NotificationRouteDto? _$v;

  String? _route;
  String? get route => _$this._route;
  set route(String? route) => _$this._route = route;

  String? _type;
  String? get type => _$this._type;
  set type(String? type) => _$this._type = type;

  String? _category;
  String? get category => _$this._category;
  set category(String? category) => _$this._category = category;

  String? _id;
  String? get id => _$this._id;
  set id(String? id) => _$this._id = id;

  NotificationRouteDtoBuilder() {
    NotificationRouteDto._defaults(this);
  }

  NotificationRouteDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _route = $v.route;
      _type = $v.type;
      _category = $v.category;
      _id = $v.id;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(NotificationRouteDto other) {
    _$v = other as _$NotificationRouteDto;
  }

  @override
  void update(void Function(NotificationRouteDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  NotificationRouteDto build() => _build();

  _$NotificationRouteDto _build() {
    final _$result = _$v ??
        _$NotificationRouteDto._(
          route: route,
          type: type,
          category: category,
          id: id,
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
