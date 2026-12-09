//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_exam_grading_version_report_row.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_exam_suppressible_cell_view.dart';
import 'package:brightpath_api/src/model/university_exam_sitting_attendance_report_row.dart';
import 'package:brightpath_api/src/model/university_exam_venue_utilisation_report_row.dart';
import 'package:brightpath_api/src/model/university_exam_registration_report_row.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'university_exam_report_view_rows_inner.g.dart';

/// UniversityExamReportViewRowsInner
///
/// Properties:
/// * [status]
/// * [count]
/// * [slotId]
/// * [venueId]
/// * [capacity]
/// * [seatsReserved]
/// * [attendanceStatus]
/// * [source_]
/// * [version]
@BuiltValue()
abstract class UniversityExamReportViewRowsInner
    implements
        Built<
          UniversityExamReportViewRowsInner,
          UniversityExamReportViewRowsInnerBuilder
        > {
  /// One Of [UniversityExamGradingVersionReportRow], [UniversityExamRegistrationReportRow], [UniversityExamSittingAttendanceReportRow], [UniversityExamVenueUtilisationReportRow]
  OneOf get oneOf;

  UniversityExamReportViewRowsInner._();

  factory UniversityExamReportViewRowsInner([
    void updates(UniversityExamReportViewRowsInnerBuilder b),
  ]) = _$UniversityExamReportViewRowsInner;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamReportViewRowsInnerBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamReportViewRowsInner> get serializer =>
      _$UniversityExamReportViewRowsInnerSerializer();
}

class _$UniversityExamReportViewRowsInnerSerializer
    implements PrimitiveSerializer<UniversityExamReportViewRowsInner> {
  @override
  final Iterable<Type> types = const [
    UniversityExamReportViewRowsInner,
    _$UniversityExamReportViewRowsInner,
  ];

  @override
  final String wireName = r'UniversityExamReportViewRowsInner';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamReportViewRowsInner object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamReportViewRowsInner object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  UniversityExamReportViewRowsInner deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamReportViewRowsInnerBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(UniversityExamRegistrationReportRow),
      FullType(UniversityExamVenueUtilisationReportRow),
      FullType(UniversityExamSittingAttendanceReportRow),
      FullType(UniversityExamGradingVersionReportRow),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf =
        serializers.deserialize(oneOfDataSrc, specifiedType: targetType)
            as OneOf;
    return result.build();
  }
}

class UniversityExamReportViewRowsInnerSource_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'mark_entry')
  static const UniversityExamReportViewRowsInnerSource_Enum markEntry =
      _$universityExamReportViewRowsInnerSourceEnum_markEntry;
  @BuiltValueEnumConst(wireName: r'result_version')
  static const UniversityExamReportViewRowsInnerSource_Enum resultVersion =
      _$universityExamReportViewRowsInnerSourceEnum_resultVersion;

  static Serializer<UniversityExamReportViewRowsInnerSource_Enum>
  get serializer => _$universityExamReportViewRowsInnerSourceEnumSerializer;

  const UniversityExamReportViewRowsInnerSource_Enum._(String name)
    : super(name);

  static BuiltSet<UniversityExamReportViewRowsInnerSource_Enum> get values =>
      _$universityExamReportViewRowsInnerSourceEnumValues;
  static UniversityExamReportViewRowsInnerSource_Enum valueOf(String name) =>
      _$universityExamReportViewRowsInnerSourceEnumValueOf(name);
}
