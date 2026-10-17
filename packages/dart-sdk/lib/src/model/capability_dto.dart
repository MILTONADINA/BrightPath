//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'capability_dto.g.dart';

/// CapabilityDto
///
/// Properties:
/// * [organizationId] - Leaf school the setting applies to
/// * [enabled]
/// * [impactAssessmentId] - Accepted privacy impact assessment id
/// * [accessibleAlternativeId] - Accessible alternative id
@BuiltValue()
abstract class CapabilityDto
    implements Built<CapabilityDto, CapabilityDtoBuilder> {
  /// Leaf school the setting applies to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  /// Accepted privacy impact assessment id
  @BuiltValueField(wireName: r'impact_assessment_id')
  String? get impactAssessmentId;

  /// Accessible alternative id
  @BuiltValueField(wireName: r'accessible_alternative_id')
  String? get accessibleAlternativeId;

  CapabilityDto._();

  factory CapabilityDto([void updates(CapabilityDtoBuilder b)]) =
      _$CapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CapabilityDto> get serializer =>
      _$CapabilityDtoSerializer();
}

class _$CapabilityDtoSerializer implements PrimitiveSerializer<CapabilityDto> {
  @override
  final Iterable<Type> types = const [CapabilityDto, _$CapabilityDto];

  @override
  final String wireName = r'CapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CapabilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    if (object.impactAssessmentId != null) {
      yield r'impact_assessment_id';
      yield serializers.serialize(
        object.impactAssessmentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.accessibleAlternativeId != null) {
      yield r'accessible_alternative_id';
      yield serializers.serialize(
        object.accessibleAlternativeId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CapabilityDto object, {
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
    required CapabilityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'enabled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.enabled = valueDes;
          break;
        case r'impact_assessment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.impactAssessmentId = valueDes;
          break;
        case r'accessible_alternative_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.accessibleAlternativeId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CapabilityDtoBuilder();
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
