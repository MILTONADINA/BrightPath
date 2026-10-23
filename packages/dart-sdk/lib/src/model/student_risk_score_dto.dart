//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/risk_factor_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_risk_score_dto.g.dart';

/// StudentRiskScoreDto
///
/// Properties:
/// * [studentId]
/// * [studentName]
/// * [riskScore]
/// * [riskLevel]
/// * [factors]
/// * [calculatedAt]
@BuiltValue()
abstract class StudentRiskScoreDto
    implements Built<StudentRiskScoreDto, StudentRiskScoreDtoBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'student_name')
  String? get studentName;

  @BuiltValueField(wireName: r'risk_score')
  num get riskScore;

  @BuiltValueField(wireName: r'risk_level')
  StudentRiskScoreDtoRiskLevelEnum get riskLevel;
  // enum riskLevelEnum {  low,  medium,  high,  critical,  };

  @BuiltValueField(wireName: r'factors')
  BuiltList<RiskFactorDto> get factors;

  @BuiltValueField(wireName: r'calculated_at')
  DateTime get calculatedAt;

  StudentRiskScoreDto._();

  factory StudentRiskScoreDto([void updates(StudentRiskScoreDtoBuilder b)]) =
      _$StudentRiskScoreDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentRiskScoreDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentRiskScoreDto> get serializer =>
      _$StudentRiskScoreDtoSerializer();
}

class _$StudentRiskScoreDtoSerializer
    implements PrimitiveSerializer<StudentRiskScoreDto> {
  @override
  final Iterable<Type> types = const [
    StudentRiskScoreDto,
    _$StudentRiskScoreDto,
  ];

  @override
  final String wireName = r'StudentRiskScoreDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentRiskScoreDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.studentName != null) {
      yield r'student_name';
      yield serializers.serialize(
        object.studentName,
        specifiedType: const FullType(String),
      );
    }
    yield r'risk_score';
    yield serializers.serialize(
      object.riskScore,
      specifiedType: const FullType(num),
    );
    yield r'risk_level';
    yield serializers.serialize(
      object.riskLevel,
      specifiedType: const FullType(StudentRiskScoreDtoRiskLevelEnum),
    );
    yield r'factors';
    yield serializers.serialize(
      object.factors,
      specifiedType: const FullType(BuiltList, [FullType(RiskFactorDto)]),
    );
    yield r'calculated_at';
    yield serializers.serialize(
      object.calculatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentRiskScoreDto object, {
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
    required StudentRiskScoreDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'student_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentName = valueDes;
          break;
        case r'risk_score':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.riskScore = valueDes;
          break;
        case r'risk_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StudentRiskScoreDtoRiskLevelEnum),
          ) as StudentRiskScoreDtoRiskLevelEnum;
          result.riskLevel = valueDes;
          break;
        case r'factors':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(RiskFactorDto)]),
          ) as BuiltList<RiskFactorDto>;
          result.factors.replace(valueDes);
          break;
        case r'calculated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.calculatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentRiskScoreDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentRiskScoreDtoBuilder();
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

class StudentRiskScoreDtoRiskLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'low')
  static const StudentRiskScoreDtoRiskLevelEnum low =
      _$studentRiskScoreDtoRiskLevelEnum_low;
  @BuiltValueEnumConst(wireName: r'medium')
  static const StudentRiskScoreDtoRiskLevelEnum medium =
      _$studentRiskScoreDtoRiskLevelEnum_medium;
  @BuiltValueEnumConst(wireName: r'high')
  static const StudentRiskScoreDtoRiskLevelEnum high =
      _$studentRiskScoreDtoRiskLevelEnum_high;
  @BuiltValueEnumConst(wireName: r'critical')
  static const StudentRiskScoreDtoRiskLevelEnum critical =
      _$studentRiskScoreDtoRiskLevelEnum_critical;

  static Serializer<StudentRiskScoreDtoRiskLevelEnum> get serializer =>
      _$studentRiskScoreDtoRiskLevelEnumSerializer;

  const StudentRiskScoreDtoRiskLevelEnum._(String name) : super(name);

  static BuiltSet<StudentRiskScoreDtoRiskLevelEnum> get values =>
      _$studentRiskScoreDtoRiskLevelEnumValues;
  static StudentRiskScoreDtoRiskLevelEnum valueOf(String name) =>
      _$studentRiskScoreDtoRiskLevelEnumValueOf(name);
}
