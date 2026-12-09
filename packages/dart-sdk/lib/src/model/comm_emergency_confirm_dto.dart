//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_emergency_confirm_dto.g.dart';

/// CommEmergencyConfirmDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [organizationId] - The school (organization) the incident belongs to
@BuiltValue()
abstract class CommEmergencyConfirmDto
    implements Built<CommEmergencyConfirmDto, CommEmergencyConfirmDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The school (organization) the incident belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  CommEmergencyConfirmDto._();

  factory CommEmergencyConfirmDto([
    void updates(CommEmergencyConfirmDtoBuilder b),
  ]) = _$CommEmergencyConfirmDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommEmergencyConfirmDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommEmergencyConfirmDto> get serializer =>
      _$CommEmergencyConfirmDtoSerializer();
}

class _$CommEmergencyConfirmDtoSerializer
    implements PrimitiveSerializer<CommEmergencyConfirmDto> {
  @override
  final Iterable<Type> types = const [
    CommEmergencyConfirmDto,
    _$CommEmergencyConfirmDto,
  ];

  @override
  final String wireName = r'CommEmergencyConfirmDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommEmergencyConfirmDto object, {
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
    CommEmergencyConfirmDto object, {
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
    required CommEmergencyConfirmDtoBuilder result,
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
  CommEmergencyConfirmDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommEmergencyConfirmDtoBuilder();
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
