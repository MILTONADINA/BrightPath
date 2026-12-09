//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_report_suppression_view.g.dart';

/// UniversityExamReportSuppressionView
///
/// Properties:
/// * [minCohortSize]
@BuiltValue()
abstract class UniversityExamReportSuppressionView
    implements
        Built<
          UniversityExamReportSuppressionView,
          UniversityExamReportSuppressionViewBuilder
        > {
  @BuiltValueField(wireName: r'min_cohort_size')
  int get minCohortSize;

  UniversityExamReportSuppressionView._();

  factory UniversityExamReportSuppressionView([
    void updates(UniversityExamReportSuppressionViewBuilder b),
  ]) = _$UniversityExamReportSuppressionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamReportSuppressionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamReportSuppressionView> get serializer =>
      _$UniversityExamReportSuppressionViewSerializer();
}

class _$UniversityExamReportSuppressionViewSerializer
    implements PrimitiveSerializer<UniversityExamReportSuppressionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamReportSuppressionView,
    _$UniversityExamReportSuppressionView,
  ];

  @override
  final String wireName = r'UniversityExamReportSuppressionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamReportSuppressionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'min_cohort_size';
    yield serializers.serialize(
      object.minCohortSize,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamReportSuppressionView object, {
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
    required UniversityExamReportSuppressionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'min_cohort_size':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.minCohortSize = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamReportSuppressionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamReportSuppressionViewBuilder();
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
