//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_course_result_dto.g.dart';

/// TertiaryCourseResultDto
///
/// Properties:
/// * [courseRef]
/// * [attemptNo]
/// * [score] - Decimal string
/// * [weight] - Decimal string, > 0
/// * [scaleVersion]
/// * [roundingVersion]
@BuiltValue()
abstract class TertiaryCourseResultDto
    implements Built<TertiaryCourseResultDto, TertiaryCourseResultDtoBuilder> {
  @BuiltValueField(wireName: r'course_ref')
  String get courseRef;

  @BuiltValueField(wireName: r'attempt_no')
  num get attemptNo;

  /// Decimal string
  @BuiltValueField(wireName: r'score')
  String get score;

  /// Decimal string, > 0
  @BuiltValueField(wireName: r'weight')
  String get weight;

  @BuiltValueField(wireName: r'scale_version')
  String get scaleVersion;

  @BuiltValueField(wireName: r'rounding_version')
  String get roundingVersion;

  TertiaryCourseResultDto._();

  factory TertiaryCourseResultDto([
    void updates(TertiaryCourseResultDtoBuilder b),
  ]) = _$TertiaryCourseResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCourseResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCourseResultDto> get serializer =>
      _$TertiaryCourseResultDtoSerializer();
}

class _$TertiaryCourseResultDtoSerializer
    implements PrimitiveSerializer<TertiaryCourseResultDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryCourseResultDto,
    _$TertiaryCourseResultDto,
  ];

  @override
  final String wireName = r'TertiaryCourseResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCourseResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_ref';
    yield serializers.serialize(
      object.courseRef,
      specifiedType: const FullType(String),
    );
    yield r'attempt_no';
    yield serializers.serialize(
      object.attemptNo,
      specifiedType: const FullType(num),
    );
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(String),
    );
    yield r'weight';
    yield serializers.serialize(
      object.weight,
      specifiedType: const FullType(String),
    );
    yield r'scale_version';
    yield serializers.serialize(
      object.scaleVersion,
      specifiedType: const FullType(String),
    );
    yield r'rounding_version';
    yield serializers.serialize(
      object.roundingVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryCourseResultDto object, {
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
    required TertiaryCourseResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseRef = valueDes;
          break;
        case r'attempt_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attemptNo = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.score = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.weight = valueDes;
          break;
        case r'scale_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scaleVersion = valueDes;
          break;
        case r'rounding_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roundingVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryCourseResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCourseResultDtoBuilder();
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
