//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configure_leave_policy_dto.g.dart';

/// ConfigureLeavePolicyDto
///
/// Properties:
/// * [organizationId] - School (organization) the leave policy applies to
/// * [intentId] - Client-generated idempotency key
/// * [policyReference] - Reference to the school's signed leave policy document (LB-07); the platform stores the reference, not policy text
@BuiltValue()
abstract class ConfigureLeavePolicyDto
    implements Built<ConfigureLeavePolicyDto, ConfigureLeavePolicyDtoBuilder> {
  /// School (organization) the leave policy applies to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client-generated idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Reference to the school's signed leave policy document (LB-07); the platform stores the reference, not policy text
  @BuiltValueField(wireName: r'policy_reference')
  String get policyReference;

  ConfigureLeavePolicyDto._();

  factory ConfigureLeavePolicyDto([
    void updates(ConfigureLeavePolicyDtoBuilder b),
  ]) = _$ConfigureLeavePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfigureLeavePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfigureLeavePolicyDto> get serializer =>
      _$ConfigureLeavePolicyDtoSerializer();
}

class _$ConfigureLeavePolicyDtoSerializer
    implements PrimitiveSerializer<ConfigureLeavePolicyDto> {
  @override
  final Iterable<Type> types = const [
    ConfigureLeavePolicyDto,
    _$ConfigureLeavePolicyDto,
  ];

  @override
  final String wireName = r'ConfigureLeavePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfigureLeavePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'policy_reference';
    yield serializers.serialize(
      object.policyReference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConfigureLeavePolicyDto object, {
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
    required ConfigureLeavePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'policy_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyReference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConfigureLeavePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfigureLeavePolicyDtoBuilder();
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
