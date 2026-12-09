//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_mentorship_relationship_row_response_dto.dart';
import 'package:brightpath_api/src/model/alumni_mentorship_review_row_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_review_result_response_dto.g.dart';

/// AlumniMentorshipReviewResultResponseDto
///
/// Properties:
/// * [review]
/// * [relationship]
@BuiltValue()
abstract class AlumniMentorshipReviewResultResponseDto
    implements
        Built<
          AlumniMentorshipReviewResultResponseDto,
          AlumniMentorshipReviewResultResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'review')
  AlumniMentorshipReviewRowResponseDto get review;

  @BuiltValueField(wireName: r'relationship')
  AlumniMentorshipRelationshipRowResponseDto? get relationship;

  AlumniMentorshipReviewResultResponseDto._();

  factory AlumniMentorshipReviewResultResponseDto([
    void updates(AlumniMentorshipReviewResultResponseDtoBuilder b),
  ]) = _$AlumniMentorshipReviewResultResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipReviewResultResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipReviewResultResponseDto> get serializer =>
      _$AlumniMentorshipReviewResultResponseDtoSerializer();
}

class _$AlumniMentorshipReviewResultResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipReviewResultResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipReviewResultResponseDto,
    _$AlumniMentorshipReviewResultResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipReviewResultResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipReviewResultResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'review';
    yield serializers.serialize(
      object.review,
      specifiedType: const FullType(AlumniMentorshipReviewRowResponseDto),
    );
    yield r'relationship';
    yield object.relationship == null
        ? null
        : serializers.serialize(
            object.relationship,
            specifiedType: const FullType.nullable(
              AlumniMentorshipRelationshipRowResponseDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipReviewResultResponseDto object, {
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
    required AlumniMentorshipReviewResultResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipReviewRowResponseDto,
                    ),
                  )
                  as AlumniMentorshipReviewRowResponseDto;
          result.review.replace(valueDes);
          break;
        case r'relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniMentorshipRelationshipRowResponseDto,
                    ),
                  )
                  as AlumniMentorshipRelationshipRowResponseDto?;
          if (valueDes == null) continue;
          result.relationship.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipReviewResultResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipReviewResultResponseDtoBuilder();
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
