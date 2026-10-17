//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rate_limit_config_dto.g.dart';

/// RateLimitConfigDto
///
/// Properties:
/// * [maxInvitesPerHour] - Max invites per rolling hour
/// * [maxInvitesPerDay] - Max invites per rolling day
/// * [maxBulkInviteSize] - Max rows in a single bulk invite
@BuiltValue()
abstract class RateLimitConfigDto
    implements Built<RateLimitConfigDto, RateLimitConfigDtoBuilder> {
  /// Max invites per rolling hour
  @BuiltValueField(wireName: r'maxInvitesPerHour')
  num get maxInvitesPerHour;

  /// Max invites per rolling day
  @BuiltValueField(wireName: r'maxInvitesPerDay')
  num get maxInvitesPerDay;

  /// Max rows in a single bulk invite
  @BuiltValueField(wireName: r'maxBulkInviteSize')
  num get maxBulkInviteSize;

  RateLimitConfigDto._();

  factory RateLimitConfigDto([void updates(RateLimitConfigDtoBuilder b)]) =
      _$RateLimitConfigDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RateLimitConfigDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RateLimitConfigDto> get serializer =>
      _$RateLimitConfigDtoSerializer();
}

class _$RateLimitConfigDtoSerializer
    implements PrimitiveSerializer<RateLimitConfigDto> {
  @override
  final Iterable<Type> types = const [RateLimitConfigDto, _$RateLimitConfigDto];

  @override
  final String wireName = r'RateLimitConfigDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RateLimitConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'maxInvitesPerHour';
    yield serializers.serialize(
      object.maxInvitesPerHour,
      specifiedType: const FullType(num),
    );
    yield r'maxInvitesPerDay';
    yield serializers.serialize(
      object.maxInvitesPerDay,
      specifiedType: const FullType(num),
    );
    yield r'maxBulkInviteSize';
    yield serializers.serialize(
      object.maxBulkInviteSize,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RateLimitConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RateLimitConfigDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'maxInvitesPerHour':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxInvitesPerHour = valueDes;
          break;
        case r'maxInvitesPerDay':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxInvitesPerDay = valueDes;
          break;
        case r'maxBulkInviteSize':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxBulkInviteSize = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RateLimitConfigDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RateLimitConfigDtoBuilder();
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
