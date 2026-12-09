//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_report_source_version_view.g.dart';

/// UniversityExamReportSourceVersionView
///
/// Properties:
/// * [watermark]
/// * [suppressionPolicyVersion]
@BuiltValue()
abstract class UniversityExamReportSourceVersionView
    implements
        Built<
          UniversityExamReportSourceVersionView,
          UniversityExamReportSourceVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'watermark')
  DateTime? get watermark;

  @BuiltValueField(wireName: r'suppression_policy_version')
  int get suppressionPolicyVersion;

  UniversityExamReportSourceVersionView._();

  factory UniversityExamReportSourceVersionView([
    void updates(UniversityExamReportSourceVersionViewBuilder b),
  ]) = _$UniversityExamReportSourceVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamReportSourceVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamReportSourceVersionView> get serializer =>
      _$UniversityExamReportSourceVersionViewSerializer();
}

class _$UniversityExamReportSourceVersionViewSerializer
    implements PrimitiveSerializer<UniversityExamReportSourceVersionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamReportSourceVersionView,
    _$UniversityExamReportSourceVersionView,
  ];

  @override
  final String wireName = r'UniversityExamReportSourceVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamReportSourceVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'watermark';
    yield object.watermark == null
        ? null
        : serializers.serialize(
            object.watermark,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'suppression_policy_version';
    yield serializers.serialize(
      object.suppressionPolicyVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamReportSourceVersionView object, {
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
    required UniversityExamReportSourceVersionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'watermark':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.watermark = valueDes;
          break;
        case r'suppression_policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.suppressionPolicyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamReportSourceVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamReportSourceVersionViewBuilder();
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
