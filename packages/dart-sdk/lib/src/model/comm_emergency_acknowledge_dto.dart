//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_emergency_acknowledge_dto.g.dart';

/// CommEmergencyAcknowledgeDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [organizationId] - The school (organization) the incident belongs to
@BuiltValue()
abstract class CommEmergencyAcknowledgeDto
    implements
        Built<CommEmergencyAcknowledgeDto, CommEmergencyAcknowledgeDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The school (organization) the incident belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  CommEmergencyAcknowledgeDto._();

  factory CommEmergencyAcknowledgeDto([
    void updates(CommEmergencyAcknowledgeDtoBuilder b),
  ]) = _$CommEmergencyAcknowledgeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommEmergencyAcknowledgeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommEmergencyAcknowledgeDto> get serializer =>
      _$CommEmergencyAcknowledgeDtoSerializer();
}

class _$CommEmergencyAcknowledgeDtoSerializer
    implements PrimitiveSerializer<CommEmergencyAcknowledgeDto> {
  @override
  final Iterable<Type> types = const [
    CommEmergencyAcknowledgeDto,
    _$CommEmergencyAcknowledgeDto,
  ];

  @override
  final String wireName = r'CommEmergencyAcknowledgeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommEmergencyAcknowledgeDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CommEmergencyAcknowledgeDto object, {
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
    required CommEmergencyAcknowledgeDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommEmergencyAcknowledgeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommEmergencyAcknowledgeDtoBuilder();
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
