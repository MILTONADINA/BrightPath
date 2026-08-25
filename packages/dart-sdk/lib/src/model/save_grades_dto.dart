//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/teacher_grade_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_grades_dto.g.dart';

/// SaveGradesDto
///
/// Properties:
/// * [grades] - List of student grade entries (max 100)
@BuiltValue()
abstract class SaveGradesDto
    implements Built<SaveGradesDto, SaveGradesDtoBuilder> {
  /// List of student grade entries (max 100)
  @BuiltValueField(wireName: r'grades')
  BuiltList<TeacherGradeEntryDto> get grades;

  SaveGradesDto._();

  factory SaveGradesDto([void updates(SaveGradesDtoBuilder b)]) =
      _$SaveGradesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveGradesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveGradesDto> get serializer =>
      _$SaveGradesDtoSerializer();
}

class _$SaveGradesDtoSerializer implements PrimitiveSerializer<SaveGradesDto> {
  @override
  final Iterable<Type> types = const [SaveGradesDto, _$SaveGradesDto];

  @override
  final String wireName = r'SaveGradesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveGradesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grades';
    yield serializers.serialize(
      object.grades,
      specifiedType: const FullType(BuiltList, [
        FullType(TeacherGradeEntryDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveGradesDto object, {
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
    required SaveGradesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grades':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TeacherGradeEntryDto),
                    ]),
                  )
                  as BuiltList<TeacherGradeEntryDto>;
          result.grades.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveGradesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveGradesDtoBuilder();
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
