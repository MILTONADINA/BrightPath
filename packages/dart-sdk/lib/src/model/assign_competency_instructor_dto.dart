//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_competency_instructor_dto.g.dart';

/// AssignCompetencyInstructorDto
///
/// Properties:
/// * [unitId] - Competency unit ID
/// * [instructorId] - Instructor (staff) ID
@BuiltValue()
abstract class AssignCompetencyInstructorDto
    implements
        Built<
          AssignCompetencyInstructorDto,
          AssignCompetencyInstructorDtoBuilder
        > {
  /// Competency unit ID
  @BuiltValueField(wireName: r'unitId')
  String get unitId;

  /// Instructor (staff) ID
  @BuiltValueField(wireName: r'instructorId')
  String get instructorId;

  AssignCompetencyInstructorDto._();

  factory AssignCompetencyInstructorDto([
    void updates(AssignCompetencyInstructorDtoBuilder b),
  ]) = _$AssignCompetencyInstructorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignCompetencyInstructorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignCompetencyInstructorDto> get serializer =>
      _$AssignCompetencyInstructorDtoSerializer();
}

class _$AssignCompetencyInstructorDtoSerializer
    implements PrimitiveSerializer<AssignCompetencyInstructorDto> {
  @override
  final Iterable<Type> types = const [
    AssignCompetencyInstructorDto,
    _$AssignCompetencyInstructorDto,
  ];

  @override
  final String wireName = r'AssignCompetencyInstructorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignCompetencyInstructorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'unitId';
    yield serializers.serialize(
      object.unitId,
      specifiedType: const FullType(String),
    );
    yield r'instructorId';
    yield serializers.serialize(
      object.instructorId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignCompetencyInstructorDto object, {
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
    required AssignCompetencyInstructorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'unitId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitId = valueDes;
          break;
        case r'instructorId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructorId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignCompetencyInstructorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignCompetencyInstructorDtoBuilder();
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
