//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_exam_report_scope_view.dart';
import 'package:brightpath_api/src/model/university_exam_report_view_rows_inner.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_exam_report_source_version_view.dart';
import 'package:brightpath_api/src/model/university_exam_report_suppression_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_report_view.g.dart';

/// UniversityExamReportView
///
/// Properties:
/// * [reportKind]
/// * [scope]
/// * [sourceVersion]
/// * [denominator]
/// * [completeness]
/// * [suppression]
/// * [rows] - registration, venue-utilisation, sitting-attendance or grading-version rows, matching report_kind
@BuiltValue()
abstract class UniversityExamReportView
    implements
        Built<UniversityExamReportView, UniversityExamReportViewBuilder> {
  @BuiltValueField(wireName: r'report_kind')
  UniversityExamReportViewReportKindEnum get reportKind;
  // enum reportKindEnum {  registration,  venue-utilisation,  sitting-attendance,  grading-version,  };

  @BuiltValueField(wireName: r'scope')
  UniversityExamReportScopeView get scope;

  @BuiltValueField(wireName: r'source_version')
  UniversityExamReportSourceVersionView get sourceVersion;

  @BuiltValueField(wireName: r'denominator')
  int get denominator;

  @BuiltValueField(wireName: r'completeness')
  UniversityExamReportViewCompletenessEnum get completeness;
  // enum completenessEnum {  complete,  page_only,  };

  @BuiltValueField(wireName: r'suppression')
  UniversityExamReportSuppressionView get suppression;

  /// registration, venue-utilisation, sitting-attendance or grading-version rows, matching report_kind
  @BuiltValueField(wireName: r'rows')
  BuiltList<UniversityExamReportViewRowsInner> get rows;

  UniversityExamReportView._();

  factory UniversityExamReportView([
    void updates(UniversityExamReportViewBuilder b),
  ]) = _$UniversityExamReportView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamReportViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamReportView> get serializer =>
      _$UniversityExamReportViewSerializer();
}

class _$UniversityExamReportViewSerializer
    implements PrimitiveSerializer<UniversityExamReportView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamReportView,
    _$UniversityExamReportView,
  ];

  @override
  final String wireName = r'UniversityExamReportView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamReportView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'report_kind';
    yield serializers.serialize(
      object.reportKind,
      specifiedType: const FullType(UniversityExamReportViewReportKindEnum),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(UniversityExamReportScopeView),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(UniversityExamReportSourceVersionView),
    );
    yield r'denominator';
    yield serializers.serialize(
      object.denominator,
      specifiedType: const FullType(int),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(UniversityExamReportViewCompletenessEnum),
    );
    yield r'suppression';
    yield serializers.serialize(
      object.suppression,
      specifiedType: const FullType(UniversityExamReportSuppressionView),
    );
    yield r'rows';
    yield serializers.serialize(
      object.rows,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityExamReportViewRowsInner),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamReportView object, {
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
    required UniversityExamReportViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'report_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamReportViewReportKindEnum,
                    ),
                  )
                  as UniversityExamReportViewReportKindEnum;
          result.reportKind = valueDes;
          break;
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamReportScopeView,
                    ),
                  )
                  as UniversityExamReportScopeView;
          result.scope.replace(valueDes);
          break;
        case r'source_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamReportSourceVersionView,
                    ),
                  )
                  as UniversityExamReportSourceVersionView;
          result.sourceVersion.replace(valueDes);
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.denominator = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamReportViewCompletenessEnum,
                    ),
                  )
                  as UniversityExamReportViewCompletenessEnum;
          result.completeness = valueDes;
          break;
        case r'suppression':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamReportSuppressionView,
                    ),
                  )
                  as UniversityExamReportSuppressionView;
          result.suppression.replace(valueDes);
          break;
        case r'rows':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityExamReportViewRowsInner),
                    ]),
                  )
                  as BuiltList<UniversityExamReportViewRowsInner>;
          result.rows.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamReportView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamReportViewBuilder();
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

class UniversityExamReportViewReportKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'registration')
  static const UniversityExamReportViewReportKindEnum registration =
      _$universityExamReportViewReportKindEnum_registration;
  @BuiltValueEnumConst(wireName: r'venue-utilisation')
  static const UniversityExamReportViewReportKindEnum venueUtilisation =
      _$universityExamReportViewReportKindEnum_venueUtilisation;
  @BuiltValueEnumConst(wireName: r'sitting-attendance')
  static const UniversityExamReportViewReportKindEnum sittingAttendance =
      _$universityExamReportViewReportKindEnum_sittingAttendance;
  @BuiltValueEnumConst(wireName: r'grading-version')
  static const UniversityExamReportViewReportKindEnum gradingVersion =
      _$universityExamReportViewReportKindEnum_gradingVersion;

  static Serializer<UniversityExamReportViewReportKindEnum> get serializer =>
      _$universityExamReportViewReportKindEnumSerializer;

  const UniversityExamReportViewReportKindEnum._(String name) : super(name);

  static BuiltSet<UniversityExamReportViewReportKindEnum> get values =>
      _$universityExamReportViewReportKindEnumValues;
  static UniversityExamReportViewReportKindEnum valueOf(String name) =>
      _$universityExamReportViewReportKindEnumValueOf(name);
}

class UniversityExamReportViewCompletenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'complete')
  static const UniversityExamReportViewCompletenessEnum complete =
      _$universityExamReportViewCompletenessEnum_complete;
  @BuiltValueEnumConst(wireName: r'page_only')
  static const UniversityExamReportViewCompletenessEnum pageOnly =
      _$universityExamReportViewCompletenessEnum_pageOnly;

  static Serializer<UniversityExamReportViewCompletenessEnum> get serializer =>
      _$universityExamReportViewCompletenessEnumSerializer;

  const UniversityExamReportViewCompletenessEnum._(String name) : super(name);

  static BuiltSet<UniversityExamReportViewCompletenessEnum> get values =>
      _$universityExamReportViewCompletenessEnumValues;
  static UniversityExamReportViewCompletenessEnum valueOf(String name) =>
      _$universityExamReportViewCompletenessEnumValueOf(name);
}
