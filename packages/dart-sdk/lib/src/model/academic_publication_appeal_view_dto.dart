//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_appeal_view_dto.g.dart';

/// AcademicPublicationAppealViewDto
///
/// Properties:
/// * [id]
/// * [publishedVersionId]
/// * [assessmentId]
/// * [learnerId]
/// * [status]
/// * [deadlineAt]
/// * [evidenceCount]
/// * [reviewerId]
/// * [decisionReason]
/// * [nextReviewNotice]
/// * [correctionVersionId]
/// * [filedAt]
/// * [decidedAt]
@BuiltValue()
abstract class AcademicPublicationAppealViewDto
    implements
        Built<
          AcademicPublicationAppealViewDto,
          AcademicPublicationAppealViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'published_version_id')
  String get publishedVersionId;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'deadline_at')
  DateTime get deadlineAt;

  @BuiltValueField(wireName: r'evidence_count')
  int get evidenceCount;

  @BuiltValueField(wireName: r'reviewer_id')
  String? get reviewerId;

  @BuiltValueField(wireName: r'decision_reason')
  String? get decisionReason;

  @BuiltValueField(wireName: r'next_review_notice')
  String? get nextReviewNotice;

  @BuiltValueField(wireName: r'correction_version_id')
  String? get correctionVersionId;

  @BuiltValueField(wireName: r'filed_at')
  DateTime get filedAt;

  @BuiltValueField(wireName: r'decided_at')
  DateTime? get decidedAt;

  AcademicPublicationAppealViewDto._();

  factory AcademicPublicationAppealViewDto([
    void updates(AcademicPublicationAppealViewDtoBuilder b),
  ]) = _$AcademicPublicationAppealViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationAppealViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationAppealViewDto> get serializer =>
      _$AcademicPublicationAppealViewDtoSerializer();
}

class _$AcademicPublicationAppealViewDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationAppealViewDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationAppealViewDto,
    _$AcademicPublicationAppealViewDto,
  ];

  @override
  final String wireName = r'AcademicPublicationAppealViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationAppealViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'published_version_id';
    yield serializers.serialize(
      object.publishedVersionId,
      specifiedType: const FullType(String),
    );
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'deadline_at';
    yield serializers.serialize(
      object.deadlineAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'evidence_count';
    yield serializers.serialize(
      object.evidenceCount,
      specifiedType: const FullType(int),
    );
    yield r'reviewer_id';
    yield object.reviewerId == null
        ? null
        : serializers.serialize(
            object.reviewerId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decision_reason';
    yield object.decisionReason == null
        ? null
        : serializers.serialize(
            object.decisionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'next_review_notice';
    yield object.nextReviewNotice == null
        ? null
        : serializers.serialize(
            object.nextReviewNotice,
            specifiedType: const FullType.nullable(String),
          );
    yield r'correction_version_id';
    yield object.correctionVersionId == null
        ? null
        : serializers.serialize(
            object.correctionVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'filed_at';
    yield serializers.serialize(
      object.filedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'decided_at';
    yield object.decidedAt == null
        ? null
        : serializers.serialize(
            object.decidedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationAppealViewDto object, {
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
    required AcademicPublicationAppealViewDtoBuilder result,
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
        case r'published_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedVersionId = valueDes;
          break;
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'deadline_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.deadlineAt = valueDes;
          break;
        case r'evidence_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.evidenceCount = valueDes;
          break;
        case r'reviewer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reviewerId = valueDes;
          break;
        case r'decision_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionReason = valueDes;
          break;
        case r'next_review_notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextReviewNotice = valueDes;
          break;
        case r'correction_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctionVersionId = valueDes;
          break;
        case r'filed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.filedAt = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationAppealViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationAppealViewDtoBuilder();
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
