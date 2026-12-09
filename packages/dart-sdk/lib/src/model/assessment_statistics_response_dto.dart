//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_statistics_response_dto.g.dart';

/// AssessmentStatisticsResponseDto
///
/// Properties:
/// * [count]
/// * [passed] - null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.
/// * [failed] - null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.
/// * [average]
/// * [passRate] - null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.
/// * [failRate] - null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.
/// * [highest]
/// * [lowest]
/// * [passThreshold] - The assessment passing_marks used for passed/failed; null when not configured.
/// * [passThresholdConfigured]
@BuiltValue()
abstract class AssessmentStatisticsResponseDto
    implements
        Built<
          AssessmentStatisticsResponseDto,
          AssessmentStatisticsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'count')
  int get count;

  /// null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.
  @BuiltValueField(wireName: r'passed')
  int? get passed;

  /// null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.
  @BuiltValueField(wireName: r'failed')
  int? get failed;

  @BuiltValueField(wireName: r'average')
  num get average;

  /// null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.
  @BuiltValueField(wireName: r'passRate')
  int? get passRate;

  /// null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.
  @BuiltValueField(wireName: r'failRate')
  int? get failRate;

  @BuiltValueField(wireName: r'highest')
  num get highest;

  @BuiltValueField(wireName: r'lowest')
  num get lowest;

  /// The assessment passing_marks used for passed/failed; null when not configured.
  @BuiltValueField(wireName: r'passThreshold')
  num? get passThreshold;

  @BuiltValueField(wireName: r'passThresholdConfigured')
  bool get passThresholdConfigured;

  AssessmentStatisticsResponseDto._();

  factory AssessmentStatisticsResponseDto([
    void updates(AssessmentStatisticsResponseDtoBuilder b),
  ]) = _$AssessmentStatisticsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentStatisticsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentStatisticsResponseDto> get serializer =>
      _$AssessmentStatisticsResponseDtoSerializer();
}

class _$AssessmentStatisticsResponseDtoSerializer
    implements PrimitiveSerializer<AssessmentStatisticsResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentStatisticsResponseDto,
    _$AssessmentStatisticsResponseDto,
  ];

  @override
  final String wireName = r'AssessmentStatisticsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentStatisticsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(int),
    );
    yield r'passed';
    yield object.passed == null
        ? null
        : serializers.serialize(
            object.passed,
            specifiedType: const FullType.nullable(int),
          );
    yield r'failed';
    yield object.failed == null
        ? null
        : serializers.serialize(
            object.failed,
            specifiedType: const FullType.nullable(int),
          );
    yield r'average';
    yield serializers.serialize(
      object.average,
      specifiedType: const FullType(num),
    );
    yield r'passRate';
    yield object.passRate == null
        ? null
        : serializers.serialize(
            object.passRate,
            specifiedType: const FullType.nullable(int),
          );
    yield r'failRate';
    yield object.failRate == null
        ? null
        : serializers.serialize(
            object.failRate,
            specifiedType: const FullType.nullable(int),
          );
    yield r'highest';
    yield serializers.serialize(
      object.highest,
      specifiedType: const FullType(num),
    );
    yield r'lowest';
    yield serializers.serialize(
      object.lowest,
      specifiedType: const FullType(num),
    );
    yield r'passThreshold';
    yield object.passThreshold == null
        ? null
        : serializers.serialize(
            object.passThreshold,
            specifiedType: const FullType.nullable(num),
          );
    yield r'passThresholdConfigured';
    yield serializers.serialize(
      object.passThresholdConfigured,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentStatisticsResponseDto object, {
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
    required AssessmentStatisticsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.count = valueDes;
          break;
        case r'passed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.passed = valueDes;
          break;
        case r'failed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.failed = valueDes;
          break;
        case r'average':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.average = valueDes;
          break;
        case r'passRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.passRate = valueDes;
          break;
        case r'failRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.failRate = valueDes;
          break;
        case r'highest':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.highest = valueDes;
          break;
        case r'lowest':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.lowest = valueDes;
          break;
        case r'passThreshold':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.passThreshold = valueDes;
          break;
        case r'passThresholdConfigured':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passThresholdConfigured = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentStatisticsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentStatisticsResponseDtoBuilder();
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
