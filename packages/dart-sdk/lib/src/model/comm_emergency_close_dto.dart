//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_emergency_close_dto.g.dart';

/// CommEmergencyCloseDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [organizationId] - The school (organization) the incident belongs to
/// * [afterActionRef] - Reference to the after-action review record
@BuiltValue()
abstract class CommEmergencyCloseDto
    implements Built<CommEmergencyCloseDto, CommEmergencyCloseDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The school (organization) the incident belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Reference to the after-action review record
  @BuiltValueField(wireName: r'after_action_ref')
  String get afterActionRef;

  CommEmergencyCloseDto._();

  factory CommEmergencyCloseDto([
    void updates(CommEmergencyCloseDtoBuilder b),
  ]) = _$CommEmergencyCloseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommEmergencyCloseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommEmergencyCloseDto> get serializer =>
      _$CommEmergencyCloseDtoSerializer();
}

class _$CommEmergencyCloseDtoSerializer
    implements PrimitiveSerializer<CommEmergencyCloseDto> {
  @override
  final Iterable<Type> types = const [
    CommEmergencyCloseDto,
    _$CommEmergencyCloseDto,
  ];

  @override
  final String wireName = r'CommEmergencyCloseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommEmergencyCloseDto object, {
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
    yield r'after_action_ref';
    yield serializers.serialize(
      object.afterActionRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommEmergencyCloseDto object, {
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
    required CommEmergencyCloseDtoBuilder result,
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
        case r'after_action_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.afterActionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommEmergencyCloseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommEmergencyCloseDtoBuilder();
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
