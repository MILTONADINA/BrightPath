//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/class_performance_grade_dto.dart';
import 'package:brightpath_api/src/model/class_performance_enrollment_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_performance_report_response_dto.g.dart';

/// ClassPerformanceReportResponseDto
///
/// Properties:
/// * [totalStudents]
/// * [avgScore] - Mean grade percentage, fixed to one decimal place
/// * [passRate] - Passing grade-row percentage, fixed to one decimal place
/// * [highestScore]
/// * [lowestScore]
/// * [grades]
/// * [students]
/// * [profileMap] - Tenant-verified profile names keyed by profile UUID
@BuiltValue()
abstract class ClassPerformanceReportResponseDto
    implements
        Built<
          ClassPerformanceReportResponseDto,
          ClassPerformanceReportResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'totalStudents')
  num get totalStudents;

  /// Mean grade percentage, fixed to one decimal place
  @BuiltValueField(wireName: r'avgScore')
  String get avgScore;

  /// Passing grade-row percentage, fixed to one decimal place
  @BuiltValueField(wireName: r'passRate')
  String get passRate;

  @BuiltValueField(wireName: r'highestScore')
  num? get highestScore;

  @BuiltValueField(wireName: r'lowestScore')
  num? get lowestScore;

  @BuiltValueField(wireName: r'grades')
  BuiltList<ClassPerformanceGradeDto> get grades;

  @BuiltValueField(wireName: r'students')
  BuiltList<ClassPerformanceEnrollmentDto> get students;

  /// Tenant-verified profile names keyed by profile UUID
  @BuiltValueField(wireName: r'profileMap')
  BuiltMap<String, String> get profileMap;

  ClassPerformanceReportResponseDto._();

  factory ClassPerformanceReportResponseDto([
    void updates(ClassPerformanceReportResponseDtoBuilder b),
  ]) = _$ClassPerformanceReportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassPerformanceReportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassPerformanceReportResponseDto> get serializer =>
      _$ClassPerformanceReportResponseDtoSerializer();
}

class _$ClassPerformanceReportResponseDtoSerializer
    implements PrimitiveSerializer<ClassPerformanceReportResponseDto> {
  @override
  final Iterable<Type> types = const [
    ClassPerformanceReportResponseDto,
    _$ClassPerformanceReportResponseDto,
  ];

  @override
  final String wireName = r'ClassPerformanceReportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassPerformanceReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalStudents';
    yield serializers.serialize(
      object.totalStudents,
      specifiedType: const FullType(num),
    );
    yield r'avgScore';
    yield serializers.serialize(
      object.avgScore,
      specifiedType: const FullType(String),
    );
    yield r'passRate';
    yield serializers.serialize(
      object.passRate,
      specifiedType: const FullType(String),
    );
    yield r'highestScore';
    yield object.highestScore == null
        ? null
        : serializers.serialize(
            object.highestScore,
            specifiedType: const FullType.nullable(num),
          );
    yield r'lowestScore';
    yield object.lowestScore == null
        ? null
        : serializers.serialize(
            object.lowestScore,
            specifiedType: const FullType.nullable(num),
          );
    yield r'grades';
    yield serializers.serialize(
      object.grades,
      specifiedType: const FullType(BuiltList, [
        FullType(ClassPerformanceGradeDto),
      ]),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(BuiltList, [
        FullType(ClassPerformanceEnrollmentDto),
      ]),
    );
    yield r'profileMap';
    yield serializers.serialize(
      object.profileMap,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(String),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassPerformanceReportResponseDto object, {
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
    required ClassPerformanceReportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalStudents':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStudents = valueDes;
          break;
        case r'avgScore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.avgScore = valueDes;
          break;
        case r'passRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.passRate = valueDes;
          break;
        case r'highestScore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.highestScore = valueDes;
          break;
        case r'lowestScore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.lowestScore = valueDes;
          break;
        case r'grades':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ClassPerformanceGradeDto),
                    ]),
                  )
                  as BuiltList<ClassPerformanceGradeDto>;
          result.grades.replace(valueDes);
          break;
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ClassPerformanceEnrollmentDto),
                    ]),
                  )
                  as BuiltList<ClassPerformanceEnrollmentDto>;
          result.students.replace(valueDes);
          break;
        case r'profileMap':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.profileMap.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassPerformanceReportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassPerformanceReportResponseDtoBuilder();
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
