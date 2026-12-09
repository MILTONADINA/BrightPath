//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'submit_practice_test_result_dto.g.dart';

/// SubmitPracticeTestResultDto
///
/// Properties:
/// * [examType] - Practice exam type
/// * [studentId] - Student
/// * [moduleId] - Module / test id
/// * [score] - Score (0-100)
/// * [timeSpentMinutes] - Time spent in minutes
@BuiltValue()
abstract class SubmitPracticeTestResultDto
    implements
        Built<SubmitPracticeTestResultDto, SubmitPracticeTestResultDtoBuilder> {
  /// Practice exam type
  @BuiltValueField(wireName: r'examType')
  String get examType;

  /// Student
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Module / test id
  @BuiltValueField(wireName: r'moduleId')
  String? get moduleId;

  /// Score (0-100)
  @BuiltValueField(wireName: r'score')
  num get score;

  /// Time spent in minutes
  @BuiltValueField(wireName: r'timeSpentMinutes')
  num? get timeSpentMinutes;

  SubmitPracticeTestResultDto._();

  factory SubmitPracticeTestResultDto([
    void updates(SubmitPracticeTestResultDtoBuilder b),
  ]) = _$SubmitPracticeTestResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubmitPracticeTestResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubmitPracticeTestResultDto> get serializer =>
      _$SubmitPracticeTestResultDtoSerializer();
}

class _$SubmitPracticeTestResultDtoSerializer
    implements PrimitiveSerializer<SubmitPracticeTestResultDto> {
  @override
  final Iterable<Type> types = const [
    SubmitPracticeTestResultDto,
    _$SubmitPracticeTestResultDto,
  ];

  @override
  final String wireName = r'SubmitPracticeTestResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubmitPracticeTestResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'examType';
    yield serializers.serialize(
      object.examType,
      specifiedType: const FullType(String),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.moduleId != null) {
      yield r'moduleId';
      yield serializers.serialize(
        object.moduleId,
        specifiedType: const FullType(String),
      );
    }
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(num),
    );
    if (object.timeSpentMinutes != null) {
      yield r'timeSpentMinutes';
      yield serializers.serialize(
        object.timeSpentMinutes,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SubmitPracticeTestResultDto object, {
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
    required SubmitPracticeTestResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'examType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examType = valueDes;
          break;
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'moduleId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.moduleId = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.score = valueDes;
          break;
        case r'timeSpentMinutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.timeSpentMinutes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubmitPracticeTestResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubmitPracticeTestResultDtoBuilder();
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
