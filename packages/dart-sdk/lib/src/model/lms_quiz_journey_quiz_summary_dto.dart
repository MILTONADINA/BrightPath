//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_quiz_summary_dto.g.dart';

/// LmsQuizJourneyQuizSummaryDto
///
/// Properties:
/// * [quizId]
/// * [publicationId]
/// * [versionNo]
/// * [windowOpensAt]
/// * [windowClosesAt]
@BuiltValue()
abstract class LmsQuizJourneyQuizSummaryDto
    implements
        Built<
          LmsQuizJourneyQuizSummaryDto,
          LmsQuizJourneyQuizSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'quiz_id')
  String get quizId;

  @BuiltValueField(wireName: r'publication_id')
  String get publicationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'window_opens_at')
  String get windowOpensAt;

  @BuiltValueField(wireName: r'window_closes_at')
  String get windowClosesAt;

  LmsQuizJourneyQuizSummaryDto._();

  factory LmsQuizJourneyQuizSummaryDto([
    void updates(LmsQuizJourneyQuizSummaryDtoBuilder b),
  ]) = _$LmsQuizJourneyQuizSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyQuizSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyQuizSummaryDto> get serializer =>
      _$LmsQuizJourneyQuizSummaryDtoSerializer();
}

class _$LmsQuizJourneyQuizSummaryDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyQuizSummaryDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyQuizSummaryDto,
    _$LmsQuizJourneyQuizSummaryDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyQuizSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyQuizSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'quiz_id';
    yield serializers.serialize(
      object.quizId,
      specifiedType: const FullType(String),
    );
    yield r'publication_id';
    yield serializers.serialize(
      object.publicationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyQuizSummaryDto object, {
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
    required LmsQuizJourneyQuizSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'quiz_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quizId = valueDes;
          break;
        case r'publication_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicationId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyQuizSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyQuizSummaryDtoBuilder();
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
