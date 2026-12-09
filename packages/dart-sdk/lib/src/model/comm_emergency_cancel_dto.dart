//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_emergency_cancel_dto.g.dart';

/// CommEmergencyCancelDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [organizationId] - The school (organization) the incident belongs to
/// * [reason] - Why the alert is cancelled (for example a false alert)
@BuiltValue()
abstract class CommEmergencyCancelDto
    implements Built<CommEmergencyCancelDto, CommEmergencyCancelDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The school (organization) the incident belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Why the alert is cancelled (for example a false alert)
  @BuiltValueField(wireName: r'reason')
  String get reason;

  CommEmergencyCancelDto._();

  factory CommEmergencyCancelDto([
    void updates(CommEmergencyCancelDtoBuilder b),
  ]) = _$CommEmergencyCancelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommEmergencyCancelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommEmergencyCancelDto> get serializer =>
      _$CommEmergencyCancelDtoSerializer();
}

class _$CommEmergencyCancelDtoSerializer
    implements PrimitiveSerializer<CommEmergencyCancelDto> {
  @override
  final Iterable<Type> types = const [
    CommEmergencyCancelDto,
    _$CommEmergencyCancelDto,
  ];

  @override
  final String wireName = r'CommEmergencyCancelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommEmergencyCancelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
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
    CommEmergencyCancelDto object, {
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
    required CommEmergencyCancelDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
  CommEmergencyCancelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommEmergencyCancelDtoBuilder();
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
