//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_lateness_review_view_dto.g.dart';

/// LmsAssignmentJourneyLatenessReviewViewDto
///
/// Properties:
/// * [factVersion]
/// * [classification]
/// * [reviewState]
/// * [reviewOutcome]
@BuiltValue()
abstract class LmsAssignmentJourneyLatenessReviewViewDto
    implements
        Built<
          LmsAssignmentJourneyLatenessReviewViewDto,
          LmsAssignmentJourneyLatenessReviewViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'factVersion')
  int get factVersion;

  @BuiltValueField(wireName: r'classification')
  LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum
  get classification;
  // enum classificationEnum {  ON_TIME,  LATE,  WITHIN_EXTENSION,  REVIEW_REQUIRED,  };

  @BuiltValueField(wireName: r'reviewState')
  LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum get reviewState;
  // enum reviewStateEnum {  REVIEWED,  };

  @BuiltValueField(wireName: r'reviewOutcome')
  LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum get reviewOutcome;
  // enum reviewOutcomeEnum {  ACCEPT,  ACCEPT_WITH_EXTENSION,  APPLY_POLICY,  REFER,  };

  LmsAssignmentJourneyLatenessReviewViewDto._();

  factory LmsAssignmentJourneyLatenessReviewViewDto([
    void updates(LmsAssignmentJourneyLatenessReviewViewDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLatenessReviewViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLatenessReviewViewDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLatenessReviewViewDto> get serializer =>
      _$LmsAssignmentJourneyLatenessReviewViewDtoSerializer();
}

class _$LmsAssignmentJourneyLatenessReviewViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLatenessReviewViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLatenessReviewViewDto,
    _$LmsAssignmentJourneyLatenessReviewViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLatenessReviewViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLatenessReviewViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factVersion';
    yield serializers.serialize(
      object.factVersion,
      specifiedType: const FullType(int),
    );
    yield r'classification';
    yield serializers.serialize(
      object.classification,
      specifiedType: const FullType(
        LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum,
      ),
    );
    yield r'reviewState';
    yield serializers.serialize(
      object.reviewState,
      specifiedType: const FullType(
        LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum,
      ),
    );
    yield r'reviewOutcome';
    yield serializers.serialize(
      object.reviewOutcome,
      specifiedType: const FullType(
        LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLatenessReviewViewDto object, {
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
    required LmsAssignmentJourneyLatenessReviewViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.factVersion = valueDes;
          break;
        case r'classification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum;
          result.classification = valueDes;
          break;
        case r'reviewState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum;
          result.reviewState = valueDes;
          break;
        case r'reviewOutcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum;
          result.reviewOutcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLatenessReviewViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLatenessReviewViewDtoBuilder();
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

class LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ON_TIME')
  static const LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum
  ON_TIME =
      _$lmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum_ON_TIME;
  @BuiltValueEnumConst(wireName: r'LATE')
  static const LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum
  LATE = _$lmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum_LATE;
  @BuiltValueEnumConst(wireName: r'WITHIN_EXTENSION')
  static const LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum
  WITHIN_EXTENSION =
      _$lmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum_WITHIN_EXTENSION;
  @BuiltValueEnumConst(wireName: r'REVIEW_REQUIRED')
  static const LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum
  REVIEW_REQUIRED =
      _$lmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum_REVIEW_REQUIRED;

  static Serializer<LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum>
  get serializer =>
      _$lmsAssignmentJourneyLatenessReviewViewDtoClassificationEnumSerializer;

  const LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum._(
    String name,
  ) : super(name);

  static BuiltSet<LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum>
  get values =>
      _$lmsAssignmentJourneyLatenessReviewViewDtoClassificationEnumValues;
  static LmsAssignmentJourneyLatenessReviewViewDtoClassificationEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLatenessReviewViewDtoClassificationEnumValueOf(
    name,
  );
}

class LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REVIEWED')
  static const LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum
  REVIEWED =
      _$lmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum_REVIEWED;

  static Serializer<LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum>
  get serializer =>
      _$lmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnumSerializer;

  const LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum>
  get values =>
      _$lmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnumValues;
  static LmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLatenessReviewViewDtoReviewStateEnumValueOf(name);
}

class LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPT')
  static const LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum
  ACCEPT = _$lmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum_ACCEPT;
  @BuiltValueEnumConst(wireName: r'ACCEPT_WITH_EXTENSION')
  static const LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum
  ACCEPT_WITH_EXTENSION =
      _$lmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum_ACCEPT_WITH_EXTENSION;
  @BuiltValueEnumConst(wireName: r'APPLY_POLICY')
  static const LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum
  APPLY_POLICY =
      _$lmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum_APPLY_POLICY;
  @BuiltValueEnumConst(wireName: r'REFER')
  static const LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum
  REFER = _$lmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum_REFER;

  static Serializer<LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum>
  get serializer =>
      _$lmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnumSerializer;

  const LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum._(
    String name,
  ) : super(name);

  static BuiltSet<LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum>
  get values =>
      _$lmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnumValues;
  static LmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnum valueOf(
    String name,
  ) =>
      _$lmsAssignmentJourneyLatenessReviewViewDtoReviewOutcomeEnumValueOf(name);
}
