//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_suspended_pickup_dto.g.dart';

/// GuardianSuspendedPickupDto
///
/// Properties:
/// * [pickupId]
/// * [name]
@BuiltValue()
abstract class GuardianSuspendedPickupDto
    implements
        Built<GuardianSuspendedPickupDto, GuardianSuspendedPickupDtoBuilder> {
  @BuiltValueField(wireName: r'pickup_id')
  String get pickupId;

  @BuiltValueField(wireName: r'name')
  String get name;

  GuardianSuspendedPickupDto._();

  factory GuardianSuspendedPickupDto(
          [void updates(GuardianSuspendedPickupDtoBuilder b)]) =
      _$GuardianSuspendedPickupDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianSuspendedPickupDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianSuspendedPickupDto> get serializer =>
      _$GuardianSuspendedPickupDtoSerializer();
}

class _$GuardianSuspendedPickupDtoSerializer
    implements PrimitiveSerializer<GuardianSuspendedPickupDto> {
  @override
  final Iterable<Type> types = const [
    GuardianSuspendedPickupDto,
    _$GuardianSuspendedPickupDto
  ];

  @override
  final String wireName = r'GuardianSuspendedPickupDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianSuspendedPickupDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pickup_id';
    yield serializers.serialize(
      object.pickupId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianSuspendedPickupDto object, {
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
    required GuardianSuspendedPickupDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pickup_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pickupId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardianSuspendedPickupDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianSuspendedPickupDtoBuilder();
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
