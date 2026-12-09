//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/owner_revenue_trend_response_dto.dart';
import 'package:brightpath_api/src/model/owner_enrollment_trend_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_aggregated_report_response_dto.g.dart';

/// OwnerAggregatedReportResponseDto
///
/// Properties:
/// * [totalSchools]
/// * [totalStudents]
/// * [totalStaff]
/// * [totalRevenue]
/// * [currency]
/// * [avgCollectionRate] - Dimensionless whole-percent collection rate
/// * [avgAttendanceRate] - Dimensionless whole-percent attendance rate
/// * [avgGpa] - Dimensionless grade-point average
/// * [enrollmentTrend]
/// * [revenueTrend]
@BuiltValue()
abstract class OwnerAggregatedReportResponseDto
    implements
        Built<
          OwnerAggregatedReportResponseDto,
          OwnerAggregatedReportResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'total_schools')
  num get totalSchools;

  @BuiltValueField(wireName: r'total_students')
  num get totalStudents;

  @BuiltValueField(wireName: r'total_staff')
  num get totalStaff;

  @BuiltValueField(wireName: r'total_revenue')
  String get totalRevenue;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Dimensionless whole-percent collection rate
  @BuiltValueField(wireName: r'avg_collection_rate')
  num get avgCollectionRate;

  /// Dimensionless whole-percent attendance rate
  @BuiltValueField(wireName: r'avg_attendance_rate')
  num get avgAttendanceRate;

  /// Dimensionless grade-point average
  @BuiltValueField(wireName: r'avg_gpa')
  num get avgGpa;

  @BuiltValueField(wireName: r'enrollment_trend')
  BuiltList<OwnerEnrollmentTrendResponseDto> get enrollmentTrend;

  @BuiltValueField(wireName: r'revenue_trend')
  BuiltList<OwnerRevenueTrendResponseDto> get revenueTrend;

  OwnerAggregatedReportResponseDto._();

  factory OwnerAggregatedReportResponseDto([
    void updates(OwnerAggregatedReportResponseDtoBuilder b),
  ]) = _$OwnerAggregatedReportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerAggregatedReportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerAggregatedReportResponseDto> get serializer =>
      _$OwnerAggregatedReportResponseDtoSerializer();
}

class _$OwnerAggregatedReportResponseDtoSerializer
    implements PrimitiveSerializer<OwnerAggregatedReportResponseDto> {
  @override
  final Iterable<Type> types = const [
    OwnerAggregatedReportResponseDto,
    _$OwnerAggregatedReportResponseDto,
  ];

  @override
  final String wireName = r'OwnerAggregatedReportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerAggregatedReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total_schools';
    yield serializers.serialize(
      object.totalSchools,
      specifiedType: const FullType(num),
    );
    yield r'total_students';
    yield serializers.serialize(
      object.totalStudents,
      specifiedType: const FullType(num),
    );
    yield r'total_staff';
    yield serializers.serialize(
      object.totalStaff,
      specifiedType: const FullType(num),
    );
    yield r'total_revenue';
    yield serializers.serialize(
      object.totalRevenue,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'avg_collection_rate';
    yield serializers.serialize(
      object.avgCollectionRate,
      specifiedType: const FullType(num),
    );
    yield r'avg_attendance_rate';
    yield serializers.serialize(
      object.avgAttendanceRate,
      specifiedType: const FullType(num),
    );
    yield r'avg_gpa';
    yield serializers.serialize(
      object.avgGpa,
      specifiedType: const FullType(num),
    );
    yield r'enrollment_trend';
    yield serializers.serialize(
      object.enrollmentTrend,
      specifiedType: const FullType(BuiltList, [
        FullType(OwnerEnrollmentTrendResponseDto),
      ]),
    );
    yield r'revenue_trend';
    yield serializers.serialize(
      object.revenueTrend,
      specifiedType: const FullType(BuiltList, [
        FullType(OwnerRevenueTrendResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerAggregatedReportResponseDto object, {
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
    required OwnerAggregatedReportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total_schools':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalSchools = valueDes;
          break;
        case r'total_students':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStudents = valueDes;
          break;
        case r'total_staff':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStaff = valueDes;
          break;
        case r'total_revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalRevenue = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'avg_collection_rate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.avgCollectionRate = valueDes;
          break;
        case r'avg_attendance_rate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.avgAttendanceRate = valueDes;
          break;
        case r'avg_gpa':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.avgGpa = valueDes;
          break;
        case r'enrollment_trend':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(OwnerEnrollmentTrendResponseDto),
                    ]),
                  )
                  as BuiltList<OwnerEnrollmentTrendResponseDto>;
          result.enrollmentTrend.replace(valueDes);
          break;
        case r'revenue_trend':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(OwnerRevenueTrendResponseDto),
                    ]),
                  )
                  as BuiltList<OwnerRevenueTrendResponseDto>;
          result.revenueTrend.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnerAggregatedReportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerAggregatedReportResponseDtoBuilder();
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
