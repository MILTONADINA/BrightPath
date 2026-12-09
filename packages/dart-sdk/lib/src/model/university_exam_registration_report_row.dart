//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_exam_suppressible_cell_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_registration_report_row.g.dart';

/// UniversityExamRegistrationReportRow
///
/// Properties:
/// * [status]
/// * [count]
@BuiltValue()
abstract class UniversityExamRegistrationReportRow
    implements
        Built<
          UniversityExamRegistrationReportRow,
          UniversityExamRegistrationReportRowBuilder
        > {
  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'count')
  UniversityExamSuppressibleCellView get count;

  UniversityExamRegistrationReportRow._();

  factory UniversityExamRegistrationReportRow([
    void updates(UniversityExamRegistrationReportRowBuilder b),
  ]) = _$UniversityExamRegistrationReportRow;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamRegistrationReportRowBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamRegistrationReportRow> get serializer =>
      _$UniversityExamRegistrationReportRowSerializer();
}

class _$UniversityExamRegistrationReportRowSerializer
    implements PrimitiveSerializer<UniversityExamRegistrationReportRow> {
  @override
  final Iterable<Type> types = const [
    UniversityExamRegistrationReportRow,
    _$UniversityExamRegistrationReportRow,
  ];

  @override
  final String wireName = r'UniversityExamRegistrationReportRow';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamRegistrationReportRow object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(UniversityExamSuppressibleCellView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamRegistrationReportRow object, {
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
    required UniversityExamRegistrationReportRowBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamSuppressibleCellView,
                    ),
                  )
                  as UniversityExamSuppressibleCellView;
          result.count.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamRegistrationReportRow deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamRegistrationReportRowBuilder();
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
