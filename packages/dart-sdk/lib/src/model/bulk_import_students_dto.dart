//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/create_student_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_students_dto.g.dart';

/// BulkImportStudentsDto
///
/// Properties:
/// * [students] - Array of student records to import (max 100)
@BuiltValue()
abstract class BulkImportStudentsDto
    implements Built<BulkImportStudentsDto, BulkImportStudentsDtoBuilder> {
  /// Array of student records to import (max 100)
  @BuiltValueField(wireName: r'students')
  BuiltList<CreateStudentDto> get students;

  BulkImportStudentsDto._();

  factory BulkImportStudentsDto([
    void updates(BulkImportStudentsDtoBuilder b),
  ]) = _$BulkImportStudentsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportStudentsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportStudentsDto> get serializer =>
      _$BulkImportStudentsDtoSerializer();
}

class _$BulkImportStudentsDtoSerializer
    implements PrimitiveSerializer<BulkImportStudentsDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportStudentsDto,
    _$BulkImportStudentsDto,
  ];

  @override
  final String wireName = r'BulkImportStudentsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportStudentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(BuiltList, [FullType(CreateStudentDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportStudentsDto object, {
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
    required BulkImportStudentsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateStudentDto),
                    ]),
                  )
                  as BuiltList<CreateStudentDto>;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkImportStudentsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportStudentsDtoBuilder();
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
