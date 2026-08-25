//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_subject_dto.g.dart';

/// AssignSubjectDto
///
/// Properties:
/// * [staffId] - Staff member identifier
/// * [subjectId] - Subject identifier
/// * [classId] - Class identifier
/// * [academicYearId] - Academic year identifier
/// * [isClassTeacher] - Whether the staff member is the class teacher
@BuiltValue()
abstract class AssignSubjectDto
    implements Built<AssignSubjectDto, AssignSubjectDtoBuilder> {
  /// Staff member identifier
  @BuiltValueField(wireName: r'staffId')
  String get staffId;

  /// Subject identifier
  @BuiltValueField(wireName: r'subjectId')
  String get subjectId;

  /// Class identifier
  @BuiltValueField(wireName: r'classId')
  String get classId;

  /// Academic year identifier
  @BuiltValueField(wireName: r'academicYearId')
  String get academicYearId;

  /// Whether the staff member is the class teacher
  @BuiltValueField(wireName: r'isClassTeacher')
  bool? get isClassTeacher;

  AssignSubjectDto._();

  factory AssignSubjectDto([void updates(AssignSubjectDtoBuilder b)]) =
      _$AssignSubjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignSubjectDtoBuilder b) => b..isClassTeacher = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignSubjectDto> get serializer =>
      _$AssignSubjectDtoSerializer();
}

class _$AssignSubjectDtoSerializer
    implements PrimitiveSerializer<AssignSubjectDto> {
  @override
  final Iterable<Type> types = const [AssignSubjectDto, _$AssignSubjectDto];

  @override
  final String wireName = r'AssignSubjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignSubjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staffId';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'subjectId';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'classId';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'academicYearId';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.isClassTeacher != null) {
      yield r'isClassTeacher';
      yield serializers.serialize(
        object.isClassTeacher,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignSubjectDto object, {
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
    required AssignSubjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staffId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'subjectId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'classId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'academicYearId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'isClassTeacher':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isClassTeacher = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignSubjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignSubjectDtoBuilder();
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
