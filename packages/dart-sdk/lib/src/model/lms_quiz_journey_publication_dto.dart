//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_publication_dto.g.dart';

/// LmsQuizJourneyPublicationDto
///
/// Properties:
/// * [id]
/// * [quizId]
/// * [versionNo]
/// * [cohortSize]
/// * [windowOpensAt]
/// * [windowClosesAt]
/// * [timezone]
/// * [questionCount]
/// * [publishedAt]
@BuiltValue()
abstract class LmsQuizJourneyPublicationDto
    implements
        Built<
          LmsQuizJourneyPublicationDto,
          LmsQuizJourneyPublicationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'quiz_id')
  String get quizId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'cohort_size')
  num get cohortSize;

  @BuiltValueField(wireName: r'window_opens_at')
  String get windowOpensAt;

  @BuiltValueField(wireName: r'window_closes_at')
  String get windowClosesAt;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'question_count')
  num get questionCount;

  @BuiltValueField(wireName: r'published_at')
  String get publishedAt;

  LmsQuizJourneyPublicationDto._();

  factory LmsQuizJourneyPublicationDto([
    void updates(LmsQuizJourneyPublicationDtoBuilder b),
  ]) = _$LmsQuizJourneyPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyPublicationDto> get serializer =>
      _$LmsQuizJourneyPublicationDtoSerializer();
}

class _$LmsQuizJourneyPublicationDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyPublicationDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyPublicationDto,
    _$LmsQuizJourneyPublicationDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'quiz_id';
    yield serializers.serialize(
      object.quizId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'cohort_size';
    yield serializers.serialize(
      object.cohortSize,
      specifiedType: const FullType(num),
    );
    yield r'window_opens_at';
    yield serializers.serialize(
      object.windowOpensAt,
      specifiedType: const FullType(String),
    );
    yield r'window_closes_at';
    yield serializers.serialize(
      object.windowClosesAt,
      specifiedType: const FullType(String),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'question_count';
    yield serializers.serialize(
      object.questionCount,
      specifiedType: const FullType(num),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyPublicationDto object, {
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
    required LmsQuizJourneyPublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'quiz_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quizId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'cohort_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.cohortSize = valueDes;
          break;
        case r'window_opens_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowOpensAt = valueDes;
          break;
        case r'window_closes_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowClosesAt = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'question_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.questionCount = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyPublicationDtoBuilder();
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
