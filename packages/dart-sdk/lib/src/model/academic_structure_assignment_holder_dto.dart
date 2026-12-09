//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_structure_assignment_holder_dto.g.dart';

/// AcademicStructureAssignmentHolderDto
///
/// Properties:
/// * [actorId]
/// * [displayName]
@BuiltValue()
abstract class AcademicStructureAssignmentHolderDto
    implements
        Built<
          AcademicStructureAssignmentHolderDto,
          AcademicStructureAssignmentHolderDtoBuilder
        > {
  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  AcademicStructureAssignmentHolderDto._();

  factory AcademicStructureAssignmentHolderDto([
    void updates(AcademicStructureAssignmentHolderDtoBuilder b),
  ]) = _$AcademicStructureAssignmentHolderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStructureAssignmentHolderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStructureAssignmentHolderDto> get serializer =>
      _$AcademicStructureAssignmentHolderDtoSerializer();
}

class _$AcademicStructureAssignmentHolderDtoSerializer
    implements PrimitiveSerializer<AcademicStructureAssignmentHolderDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStructureAssignmentHolderDto,
    _$AcademicStructureAssignmentHolderDto,
  ];

  @override
  final String wireName = r'AcademicStructureAssignmentHolderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStructureAssignmentHolderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStructureAssignmentHolderDto object, {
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
    required AcademicStructureAssignmentHolderDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicStructureAssignmentHolderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStructureAssignmentHolderDtoBuilder();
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
