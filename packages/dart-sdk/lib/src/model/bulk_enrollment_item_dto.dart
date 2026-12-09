//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_enrollment_item_dto.g.dart';

/// BulkEnrollmentItemDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [classSectionId] - Class section ID
/// * [gradeLevelId] - Grade level ID
/// * [academicYearId] - Academic year ID
@BuiltValue()
abstract class BulkEnrollmentItemDto
    implements Built<BulkEnrollmentItemDto, BulkEnrollmentItemDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Class section ID
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  /// Grade level ID
  @BuiltValueField(wireName: r'grade_level_id')
  String get gradeLevelId;

  /// Academic year ID
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  BulkEnrollmentItemDto._();

  factory BulkEnrollmentItemDto([
    void updates(BulkEnrollmentItemDtoBuilder b),
  ]) = _$BulkEnrollmentItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkEnrollmentItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkEnrollmentItemDto> get serializer =>
      _$BulkEnrollmentItemDtoSerializer();
}

class _$BulkEnrollmentItemDtoSerializer
    implements PrimitiveSerializer<BulkEnrollmentItemDto> {
  @override
  final Iterable<Type> types = const [
    BulkEnrollmentItemDto,
    _$BulkEnrollmentItemDto,
  ];

  @override
  final String wireName = r'BulkEnrollmentItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkEnrollmentItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'grade_level_id';
    yield serializers.serialize(
      object.gradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkEnrollmentItemDto object, {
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
    required BulkEnrollmentItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'grade_level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevelId = valueDes;
          break;
        case r'academic_year_id':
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
  BulkEnrollmentItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkEnrollmentItemDtoBuilder();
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
