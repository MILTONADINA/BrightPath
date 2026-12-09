//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_exam_suppressible_cell_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_grading_version_report_row.g.dart';

/// UniversityExamGradingVersionReportRow
///
/// Properties:
/// * [source_]
/// * [version]
/// * [count]
@BuiltValue()
abstract class UniversityExamGradingVersionReportRow
    implements
        Built<
          UniversityExamGradingVersionReportRow,
          UniversityExamGradingVersionReportRowBuilder
        > {
  @BuiltValueField(wireName: r'source')
  UniversityExamGradingVersionReportRowSource_Enum get source_;
  // enum source_Enum {  mark_entry,  result_version,  };

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'count')
  UniversityExamSuppressibleCellView get count;

  UniversityExamGradingVersionReportRow._();

  factory UniversityExamGradingVersionReportRow([
    void updates(UniversityExamGradingVersionReportRowBuilder b),
  ]) = _$UniversityExamGradingVersionReportRow;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamGradingVersionReportRowBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamGradingVersionReportRow> get serializer =>
      _$UniversityExamGradingVersionReportRowSerializer();
}

class _$UniversityExamGradingVersionReportRowSerializer
    implements PrimitiveSerializer<UniversityExamGradingVersionReportRow> {
  @override
  final Iterable<Type> types = const [
    UniversityExamGradingVersionReportRow,
    _$UniversityExamGradingVersionReportRow,
  ];

  @override
  final String wireName = r'UniversityExamGradingVersionReportRow';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamGradingVersionReportRow object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(
        UniversityExamGradingVersionReportRowSource_Enum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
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
    UniversityExamGradingVersionReportRow object, {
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
    required UniversityExamGradingVersionReportRowBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamGradingVersionReportRowSource_Enum,
                    ),
                  )
                  as UniversityExamGradingVersionReportRowSource_Enum;
          result.source_ = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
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
  UniversityExamGradingVersionReportRow deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamGradingVersionReportRowBuilder();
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

class UniversityExamGradingVersionReportRowSource_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'mark_entry')
  static const UniversityExamGradingVersionReportRowSource_Enum markEntry =
      _$universityExamGradingVersionReportRowSourceEnum_markEntry;
  @BuiltValueEnumConst(wireName: r'result_version')
  static const UniversityExamGradingVersionReportRowSource_Enum resultVersion =
      _$universityExamGradingVersionReportRowSourceEnum_resultVersion;

  static Serializer<UniversityExamGradingVersionReportRowSource_Enum>
  get serializer => _$universityExamGradingVersionReportRowSourceEnumSerializer;

  const UniversityExamGradingVersionReportRowSource_Enum._(String name)
    : super(name);

  static BuiltSet<UniversityExamGradingVersionReportRowSource_Enum>
  get values => _$universityExamGradingVersionReportRowSourceEnumValues;
  static UniversityExamGradingVersionReportRowSource_Enum valueOf(
    String name,
  ) => _$universityExamGradingVersionReportRowSourceEnumValueOf(name);
}
