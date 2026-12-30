//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notification_route_dto.g.dart';

/// NotificationRouteDto
///
/// Properties:
/// * [route] - In-app path
/// * [type]
/// * [category]
/// * [id]
@BuiltValue()
abstract class NotificationRouteDto
    implements Built<NotificationRouteDto, NotificationRouteDtoBuilder> {
  /// In-app path
  @BuiltValueField(wireName: r'route')
  String? get route;

  @BuiltValueField(wireName: r'type')
  String? get type;

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'id')
  String? get id;

  NotificationRouteDto._();

  factory NotificationRouteDto([void updates(NotificationRouteDtoBuilder b)]) =
      _$NotificationRouteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NotificationRouteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotificationRouteDto> get serializer =>
      _$NotificationRouteDtoSerializer();
}

class _$NotificationRouteDtoSerializer
    implements PrimitiveSerializer<NotificationRouteDto> {
  @override
  final Iterable<Type> types = const [
    NotificationRouteDto,
    _$NotificationRouteDto
  ];

  @override
  final String wireName = r'NotificationRouteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotificationRouteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.route != null) {
      yield r'route';
      yield serializers.serialize(
        object.route,
        specifiedType: const FullType(String),
      );
    }
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    NotificationRouteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required NotificationRouteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'route':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.route = valueDes;
          break;
        case r'type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.type = valueDes;
          break;
        case r'category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.category = valueDes;
          break;
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NotificationRouteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotificationRouteDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
