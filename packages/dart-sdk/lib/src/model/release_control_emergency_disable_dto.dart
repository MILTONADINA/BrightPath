//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_control_emergency_disable_dto.g.dart';

/// ReleaseControlEmergencyDisableDto
///
/// Properties:
/// * [intentId]
/// * [reason]
@BuiltValue()
abstract class ReleaseControlEmergencyDisableDto
    implements
        Built<
          ReleaseControlEmergencyDisableDto,
          ReleaseControlEmergencyDisableDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  ReleaseControlEmergencyDisableDto._();

  factory ReleaseControlEmergencyDisableDto([
    void updates(ReleaseControlEmergencyDisableDtoBuilder b),
  ]) = _$ReleaseControlEmergencyDisableDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseControlEmergencyDisableDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseControlEmergencyDisableDto> get serializer =>
      _$ReleaseControlEmergencyDisableDtoSerializer();
}

class _$ReleaseControlEmergencyDisableDtoSerializer
    implements PrimitiveSerializer<ReleaseControlEmergencyDisableDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseControlEmergencyDisableDto,
    _$ReleaseControlEmergencyDisableDto,
  ];

  @override
  final String wireName = r'ReleaseControlEmergencyDisableDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseControlEmergencyDisableDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseControlEmergencyDisableDto object, {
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
    required ReleaseControlEmergencyDisableDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseControlEmergencyDisableDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseControlEmergencyDisableDtoBuilder();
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
