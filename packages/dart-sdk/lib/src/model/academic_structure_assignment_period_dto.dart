//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_structure_assignment_period_dto.g.dart';

/// AcademicStructureAssignmentPeriodDto
///
/// Properties:
/// * [id]
/// * [name]
@BuiltValue()
abstract class AcademicStructureAssignmentPeriodDto
    implements
        Built<
          AcademicStructureAssignmentPeriodDto,
          AcademicStructureAssignmentPeriodDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  AcademicStructureAssignmentPeriodDto._();

  factory AcademicStructureAssignmentPeriodDto([
    void updates(AcademicStructureAssignmentPeriodDtoBuilder b),
  ]) = _$AcademicStructureAssignmentPeriodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStructureAssignmentPeriodDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStructureAssignmentPeriodDto> get serializer =>
      _$AcademicStructureAssignmentPeriodDtoSerializer();
}

class _$AcademicStructureAssignmentPeriodDtoSerializer
    implements PrimitiveSerializer<AcademicStructureAssignmentPeriodDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStructureAssignmentPeriodDto,
    _$AcademicStructureAssignmentPeriodDto,
  ];

  @override
  final String wireName = r'AcademicStructureAssignmentPeriodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStructureAssignmentPeriodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStructureAssignmentPeriodDto object, {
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
    required AcademicStructureAssignmentPeriodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicStructureAssignmentPeriodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStructureAssignmentPeriodDtoBuilder();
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
