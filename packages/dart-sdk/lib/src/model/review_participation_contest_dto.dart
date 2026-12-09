//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'review_participation_contest_dto.g.dart';

/// ReviewParticipationContestDto
///
/// Properties:
/// * [outcome]
@BuiltValue()
abstract class ReviewParticipationContestDto
    implements
        Built<
          ReviewParticipationContestDto,
          ReviewParticipationContestDtoBuilder
        > {
  @BuiltValueField(wireName: r'outcome')
  ReviewParticipationContestDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  UPHELD,  REJECTED,  NEEDS_INFO,  };

  ReviewParticipationContestDto._();

  factory ReviewParticipationContestDto([
    void updates(ReviewParticipationContestDtoBuilder b),
  ]) = _$ReviewParticipationContestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReviewParticipationContestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReviewParticipationContestDto> get serializer =>
      _$ReviewParticipationContestDtoSerializer();
}

class _$ReviewParticipationContestDtoSerializer
    implements PrimitiveSerializer<ReviewParticipationContestDto> {
  @override
  final Iterable<Type> types = const [
    ReviewParticipationContestDto,
    _$ReviewParticipationContestDto,
  ];

  @override
  final String wireName = r'ReviewParticipationContestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReviewParticipationContestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ReviewParticipationContestDtoOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReviewParticipationContestDto object, {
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
    required ReviewParticipationContestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReviewParticipationContestDtoOutcomeEnum,
                    ),
                  )
                  as ReviewParticipationContestDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReviewParticipationContestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReviewParticipationContestDtoBuilder();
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

class ReviewParticipationContestDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UPHELD')
  static const ReviewParticipationContestDtoOutcomeEnum UPHELD =
      _$reviewParticipationContestDtoOutcomeEnum_UPHELD;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const ReviewParticipationContestDtoOutcomeEnum REJECTED =
      _$reviewParticipationContestDtoOutcomeEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'NEEDS_INFO')
  static const ReviewParticipationContestDtoOutcomeEnum NEEDS_INFO =
      _$reviewParticipationContestDtoOutcomeEnum_NEEDS_INFO;

  static Serializer<ReviewParticipationContestDtoOutcomeEnum> get serializer =>
      _$reviewParticipationContestDtoOutcomeEnumSerializer;

  const ReviewParticipationContestDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<ReviewParticipationContestDtoOutcomeEnum> get values =>
      _$reviewParticipationContestDtoOutcomeEnumValues;
  static ReviewParticipationContestDtoOutcomeEnum valueOf(String name) =>
      _$reviewParticipationContestDtoOutcomeEnumValueOf(name);
}
