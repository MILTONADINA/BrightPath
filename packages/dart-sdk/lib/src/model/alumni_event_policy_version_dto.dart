//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_policy_version_dto.g.dart';

/// AlumniEventPolicyVersionDto
///
/// Properties:
/// * [intentId] - Stable operation identity
/// * [capacity]
/// * [windowStart]
/// * [windowEnd]
/// * [waitlistEnabled]
/// * [holdMinutes] - Holds are refused until a durable expiry job exists
/// * [expectedVersion] - CAS: the current version
@BuiltValue()
abstract class AlumniEventPolicyVersionDto
    implements
        Built<AlumniEventPolicyVersionDto, AlumniEventPolicyVersionDtoBuilder> {
  /// Stable operation identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'waitlist_enabled')
  bool get waitlistEnabled;

  /// Holds are refused until a durable expiry job exists
  @BuiltValueField(wireName: r'hold_minutes')
  num get holdMinutes;

  /// CAS: the current version
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  AlumniEventPolicyVersionDto._();

  factory AlumniEventPolicyVersionDto([
    void updates(AlumniEventPolicyVersionDtoBuilder b),
  ]) = _$AlumniEventPolicyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventPolicyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventPolicyVersionDto> get serializer =>
      _$AlumniEventPolicyVersionDtoSerializer();
}

class _$AlumniEventPolicyVersionDtoSerializer
    implements PrimitiveSerializer<AlumniEventPolicyVersionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventPolicyVersionDto,
    _$AlumniEventPolicyVersionDto,
  ];

  @override
  final String wireName = r'AlumniEventPolicyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventPolicyVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'window_start';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'waitlist_enabled';
    yield serializers.serialize(
      object.waitlistEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'hold_minutes';
    yield serializers.serialize(
      object.holdMinutes,
      specifiedType: const FullType(num),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventPolicyVersionDto object, {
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
    required AlumniEventPolicyVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'window_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'waitlist_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.waitlistEnabled = valueDes;
          break;
        case r'hold_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.holdMinutes = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventPolicyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventPolicyVersionDtoBuilder();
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
