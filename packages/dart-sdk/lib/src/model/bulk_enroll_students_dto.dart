//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_enroll_students_dto.g.dart';

/// BulkEnrollStudentsDto
///
/// Properties:
/// * [studentIds] - List of student IDs to enroll
/// * [classSectionId] - Class section ID
/// * [gradeLevelId] - Grade level ID
/// * [academicYearId] - Academic year ID
@BuiltValue()
abstract class BulkEnrollStudentsDto
    implements Built<BulkEnrollStudentsDto, BulkEnrollStudentsDtoBuilder> {
  /// List of student IDs to enroll
  @BuiltValueField(wireName: r'studentIds')
  BuiltList<String> get studentIds;

  /// Class section ID
  @BuiltValueField(wireName: r'classSectionId')
  String get classSectionId;

  /// Grade level ID
  @BuiltValueField(wireName: r'gradeLevelId')
  String get gradeLevelId;

  /// Academic year ID
  @BuiltValueField(wireName: r'academicYearId')
  String get academicYearId;

  BulkEnrollStudentsDto._();

  factory BulkEnrollStudentsDto([
    void updates(BulkEnrollStudentsDtoBuilder b),
  ]) = _$BulkEnrollStudentsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkEnrollStudentsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkEnrollStudentsDto> get serializer =>
      _$BulkEnrollStudentsDtoSerializer();
}

class _$BulkEnrollStudentsDtoSerializer
    implements PrimitiveSerializer<BulkEnrollStudentsDto> {
  @override
  final Iterable<Type> types = const [
    BulkEnrollStudentsDto,
    _$BulkEnrollStudentsDto,
  ];

  @override
  final String wireName = r'BulkEnrollStudentsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkEnrollStudentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentIds';
    yield serializers.serialize(
      object.studentIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'classSectionId';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'gradeLevelId';
    yield serializers.serialize(
      object.gradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'academicYearId';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkEnrollStudentsDto object, {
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
    required BulkEnrollStudentsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.studentIds.replace(valueDes);
          break;
        case r'classSectionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'gradeLevelId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevelId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkEnrollStudentsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkEnrollStudentsDtoBuilder();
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
