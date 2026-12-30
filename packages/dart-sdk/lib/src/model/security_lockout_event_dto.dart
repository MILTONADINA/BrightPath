//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_lockout_event_dto.g.dart';

/// SecurityLockoutEventDto
///
/// Properties:
/// * [occurredAt]
/// * [routeClass]
/// * [ceiling]
/// * [windowSeconds] - Budget window, not a claim of current lock state
@BuiltValue()
abstract class SecurityLockoutEventDto
    implements Built<SecurityLockoutEventDto, SecurityLockoutEventDtoBuilder> {
  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  @BuiltValueField(wireName: r'route_class')
  SecurityLockoutEventDtoRouteClassEnum get routeClass;
  // enum routeClassEnum {  login,  ceremony,  };

  @BuiltValueField(wireName: r'ceiling')
  SecurityLockoutEventDtoCeilingEnum get ceiling;
  // enum ceilingEnum {  pair,  address,  ceiling,  global,  };

  /// Budget window, not a claim of current lock state
  @BuiltValueField(wireName: r'window_seconds')
  num get windowSeconds;

  SecurityLockoutEventDto._();

  factory SecurityLockoutEventDto(
          [void updates(SecurityLockoutEventDtoBuilder b)]) =
      _$SecurityLockoutEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityLockoutEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityLockoutEventDto> get serializer =>
      _$SecurityLockoutEventDtoSerializer();
}

class _$SecurityLockoutEventDtoSerializer
    implements PrimitiveSerializer<SecurityLockoutEventDto> {
  @override
  final Iterable<Type> types = const [
    SecurityLockoutEventDto,
    _$SecurityLockoutEventDto
  ];

  @override
  final String wireName = r'SecurityLockoutEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityLockoutEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'route_class';
    yield serializers.serialize(
      object.routeClass,
      specifiedType: const FullType(SecurityLockoutEventDtoRouteClassEnum),
    );
    yield r'ceiling';
    yield serializers.serialize(
      object.ceiling,
      specifiedType: const FullType(SecurityLockoutEventDtoCeilingEnum),
    );
    yield r'window_seconds';
    yield serializers.serialize(
      object.windowSeconds,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityLockoutEventDto object, {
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
    required SecurityLockoutEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'occurred_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.occurredAt = valueDes;
          break;
        case r'route_class':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SecurityLockoutEventDtoRouteClassEnum),
          ) as SecurityLockoutEventDtoRouteClassEnum;
          result.routeClass = valueDes;
          break;
        case r'ceiling':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SecurityLockoutEventDtoCeilingEnum),
          ) as SecurityLockoutEventDtoCeilingEnum;
          result.ceiling = valueDes;
          break;
        case r'window_seconds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.windowSeconds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityLockoutEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityLockoutEventDtoBuilder();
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

class SecurityLockoutEventDtoRouteClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'login')
  static const SecurityLockoutEventDtoRouteClassEnum login =
      _$securityLockoutEventDtoRouteClassEnum_login;
  @BuiltValueEnumConst(wireName: r'ceremony')
  static const SecurityLockoutEventDtoRouteClassEnum ceremony =
      _$securityLockoutEventDtoRouteClassEnum_ceremony;

  static Serializer<SecurityLockoutEventDtoRouteClassEnum> get serializer =>
      _$securityLockoutEventDtoRouteClassEnumSerializer;

  const SecurityLockoutEventDtoRouteClassEnum._(String name) : super(name);

  static BuiltSet<SecurityLockoutEventDtoRouteClassEnum> get values =>
      _$securityLockoutEventDtoRouteClassEnumValues;
  static SecurityLockoutEventDtoRouteClassEnum valueOf(String name) =>
      _$securityLockoutEventDtoRouteClassEnumValueOf(name);
}

class SecurityLockoutEventDtoCeilingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pair')
  static const SecurityLockoutEventDtoCeilingEnum pair =
      _$securityLockoutEventDtoCeilingEnum_pair;
  @BuiltValueEnumConst(wireName: r'address')
  static const SecurityLockoutEventDtoCeilingEnum address =
      _$securityLockoutEventDtoCeilingEnum_address;
  @BuiltValueEnumConst(wireName: r'ceiling')
  static const SecurityLockoutEventDtoCeilingEnum ceiling =
      _$securityLockoutEventDtoCeilingEnum_ceiling;
  @BuiltValueEnumConst(wireName: r'global')
  static const SecurityLockoutEventDtoCeilingEnum global =
      _$securityLockoutEventDtoCeilingEnum_global;

  static Serializer<SecurityLockoutEventDtoCeilingEnum> get serializer =>
      _$securityLockoutEventDtoCeilingEnumSerializer;

  const SecurityLockoutEventDtoCeilingEnum._(String name) : super(name);

  static BuiltSet<SecurityLockoutEventDtoCeilingEnum> get values =>
      _$securityLockoutEventDtoCeilingEnumValues;
  static SecurityLockoutEventDtoCeilingEnum valueOf(String name) =>
      _$securityLockoutEventDtoCeilingEnumValueOf(name);
}
