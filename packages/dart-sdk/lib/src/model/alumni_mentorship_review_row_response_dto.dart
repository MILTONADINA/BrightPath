//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_review_row_response_dto.g.dart';

/// AlumniMentorshipReviewRowResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [proposalId]
/// * [reviewerId]
/// * [conflictResult]
/// * [suitability]
/// * [disclosure]
/// * [consent]
/// * [decision]
/// * [reason]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AlumniMentorshipReviewRowResponseDto
    implements
        Built<
          AlumniMentorshipReviewRowResponseDto,
          AlumniMentorshipReviewRowResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'proposal_id')
  String get proposalId;

  @BuiltValueField(wireName: r'reviewer_id')
  String get reviewerId;

  @BuiltValueField(wireName: r'conflict_result')
  String get conflictResult;

  @BuiltValueField(wireName: r'suitability')
  String get suitability;

  @BuiltValueField(wireName: r'disclosure')
  String get disclosure;

  @BuiltValueField(wireName: r'consent')
  String get consent;

  @BuiltValueField(wireName: r'decision')
  String get decision;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AlumniMentorshipReviewRowResponseDto._();

  factory AlumniMentorshipReviewRowResponseDto([
    void updates(AlumniMentorshipReviewRowResponseDtoBuilder b),
  ]) = _$AlumniMentorshipReviewRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipReviewRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipReviewRowResponseDto> get serializer =>
      _$AlumniMentorshipReviewRowResponseDtoSerializer();
}

class _$AlumniMentorshipReviewRowResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipReviewRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipReviewRowResponseDto,
    _$AlumniMentorshipReviewRowResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipReviewRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipReviewRowResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'proposal_id';
    yield serializers.serialize(
      object.proposalId,
      specifiedType: const FullType(String),
    );
    yield r'reviewer_id';
    yield serializers.serialize(
      object.reviewerId,
      specifiedType: const FullType(String),
    );
    yield r'conflict_result';
    yield serializers.serialize(
      object.conflictResult,
      specifiedType: const FullType(String),
    );
    yield r'suitability';
    yield serializers.serialize(
      object.suitability,
      specifiedType: const FullType(String),
    );
    yield r'disclosure';
    yield serializers.serialize(
      object.disclosure,
      specifiedType: const FullType(String),
    );
    yield r'consent';
    yield serializers.serialize(
      object.consent,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipReviewRowResponseDto object, {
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
    required AlumniMentorshipReviewRowResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'proposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proposalId = valueDes;
          break;
        case r'reviewer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewerId = valueDes;
          break;
        case r'conflict_result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conflictResult = valueDes;
          break;
        case r'suitability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.suitability = valueDes;
          break;
        case r'disclosure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disclosure = valueDes;
          break;
        case r'consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consent = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decision = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipReviewRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipReviewRowResponseDtoBuilder();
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
