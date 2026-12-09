//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_placement_requirement_dto.g.dart';

/// PublishPlacementRequirementDto
///
/// Properties:
/// * [programId] - Programme whose version this governs
/// * [requirementVersion] - Next requirement version (current + 1)
/// * [placementRequired] - Whether this programme version requires a placement
@BuiltValue()
abstract class PublishPlacementRequirementDto
    implements
        Built<
          PublishPlacementRequirementDto,
          PublishPlacementRequirementDtoBuilder
        > {
  /// Programme whose version this governs
  @BuiltValueField(wireName: r'program_id')
  String get programId;

  /// Next requirement version (current + 1)
  @BuiltValueField(wireName: r'requirement_version')
  num get requirementVersion;

  /// Whether this programme version requires a placement
  @BuiltValueField(wireName: r'placement_required')
  bool get placementRequired;

  PublishPlacementRequirementDto._();

  factory PublishPlacementRequirementDto([
    void updates(PublishPlacementRequirementDtoBuilder b),
  ]) = _$PublishPlacementRequirementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishPlacementRequirementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishPlacementRequirementDto> get serializer =>
      _$PublishPlacementRequirementDtoSerializer();
}

class _$PublishPlacementRequirementDtoSerializer
    implements PrimitiveSerializer<PublishPlacementRequirementDto> {
  @override
  final Iterable<Type> types = const [
    PublishPlacementRequirementDto,
    _$PublishPlacementRequirementDto,
  ];

  @override
  final String wireName = r'PublishPlacementRequirementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishPlacementRequirementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'program_id';
    yield serializers.serialize(
      object.programId,
      specifiedType: const FullType(String),
    );
    yield r'requirement_version';
    yield serializers.serialize(
      object.requirementVersion,
      specifiedType: const FullType(num),
    );
    yield r'placement_required';
    yield serializers.serialize(
      object.placementRequired,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishPlacementRequirementDto object, {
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
    required PublishPlacementRequirementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'program_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programId = valueDes;
          break;
        case r'requirement_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.requirementVersion = valueDes;
          break;
        case r'placement_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.placementRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishPlacementRequirementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishPlacementRequirementDtoBuilder();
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
