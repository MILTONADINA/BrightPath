//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_lateness_review_dto.g.dart';

/// LmsAssignmentJourneyLatenessReviewDto
///
/// Properties:
/// * [intentId]
/// * [outcome]
/// * [reasonCode]
/// * [factVersion] - Lateness fact version under review
@BuiltValue()
abstract class LmsAssignmentJourneyLatenessReviewDto
    implements
        Built<
          LmsAssignmentJourneyLatenessReviewDto,
          LmsAssignmentJourneyLatenessReviewDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  ACCEPT,  ACCEPT_WITH_EXTENSION,  APPLY_POLICY,  REFER,  };

  @BuiltValueField(wireName: r'reasonCode')
  String get reasonCode;

  /// Lateness fact version under review
  @BuiltValueField(wireName: r'factVersion')
  num get factVersion;

  LmsAssignmentJourneyLatenessReviewDto._();

  factory LmsAssignmentJourneyLatenessReviewDto([
    void updates(LmsAssignmentJourneyLatenessReviewDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLatenessReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLatenessReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLatenessReviewDto> get serializer =>
      _$LmsAssignmentJourneyLatenessReviewDtoSerializer();
}

class _$LmsAssignmentJourneyLatenessReviewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLatenessReviewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLatenessReviewDto,
    _$LmsAssignmentJourneyLatenessReviewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLatenessReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLatenessReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum,
      ),
    );
    yield r'reasonCode';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'factVersion';
    yield serializers.serialize(
      object.factVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLatenessReviewDto object, {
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
    required LmsAssignmentJourneyLatenessReviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reasonCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        case r'factVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.factVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLatenessReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLatenessReviewDtoBuilder();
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

class LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPT')
  static const LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum ACCEPT =
      _$lmsAssignmentJourneyLatenessReviewDtoOutcomeEnum_ACCEPT;
  @BuiltValueEnumConst(wireName: r'ACCEPT_WITH_EXTENSION')
  static const LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum
  ACCEPT_WITH_EXTENSION =
      _$lmsAssignmentJourneyLatenessReviewDtoOutcomeEnum_ACCEPT_WITH_EXTENSION;
  @BuiltValueEnumConst(wireName: r'APPLY_POLICY')
  static const LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum APPLY_POLICY =
      _$lmsAssignmentJourneyLatenessReviewDtoOutcomeEnum_APPLY_POLICY;
  @BuiltValueEnumConst(wireName: r'REFER')
  static const LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum REFER =
      _$lmsAssignmentJourneyLatenessReviewDtoOutcomeEnum_REFER;

  static Serializer<LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum>
  get serializer =>
      _$lmsAssignmentJourneyLatenessReviewDtoOutcomeEnumSerializer;

  const LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum>
  get values => _$lmsAssignmentJourneyLatenessReviewDtoOutcomeEnumValues;
  static LmsAssignmentJourneyLatenessReviewDtoOutcomeEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLatenessReviewDtoOutcomeEnumValueOf(name);
}
