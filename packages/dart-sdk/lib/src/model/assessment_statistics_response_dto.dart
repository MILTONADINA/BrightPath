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
/// * [passed]
/// * [failed]
/// * [average]
/// * [passRate]
/// * [failRate]
/// * [highest]
/// * [lowest]
@BuiltValue()
abstract class AssessmentStatisticsResponseDto
    implements
        Built<
          AssessmentStatisticsResponseDto,
          AssessmentStatisticsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'count')
  int get count;

  @BuiltValueField(wireName: r'passed')
  int get passed;

  @BuiltValueField(wireName: r'failed')
  int get failed;

  @BuiltValueField(wireName: r'average')
  num get average;

  @BuiltValueField(wireName: r'passRate')
  int get passRate;

  @BuiltValueField(wireName: r'failRate')
  int get failRate;

  @BuiltValueField(wireName: r'highest')
  num get highest;

  @BuiltValueField(wireName: r'lowest')
  num get lowest;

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
    yield serializers.serialize(
      object.passed,
      specifiedType: const FullType(int),
    );
    yield r'failed';
    yield serializers.serialize(
      object.failed,
      specifiedType: const FullType(int),
    );
    yield r'average';
    yield serializers.serialize(
      object.average,
      specifiedType: const FullType(num),
    );
    yield r'passRate';
    yield serializers.serialize(
      object.passRate,
      specifiedType: const FullType(int),
    );
    yield r'failRate';
    yield serializers.serialize(
      object.failRate,
      specifiedType: const FullType(int),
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
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.count = valueDes;
          break;
        case r'passed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.passed = valueDes;
          break;
        case r'failed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.failed = valueDes;
          break;
        case r'average':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.average = valueDes;
          break;
        case r'passRate':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.passRate = valueDes;
          break;
        case r'failRate':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.failRate = valueDes;
          break;
        case r'highest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.highest = valueDes;
          break;
        case r'lowest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.lowest = valueDes;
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
