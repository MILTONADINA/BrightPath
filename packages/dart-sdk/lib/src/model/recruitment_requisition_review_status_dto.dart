//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_requisition_review_status_dto.g.dart';

/// RecruitmentRequisitionReviewStatusDto
///
/// Properties:
/// * [requisitionId]
/// * [reviewedRevision]
/// * [currentRevision]
/// * [reviewValid]
/// * [refusal]
@BuiltValue()
abstract class RecruitmentRequisitionReviewStatusDto
    implements
        Built<
          RecruitmentRequisitionReviewStatusDto,
          RecruitmentRequisitionReviewStatusDtoBuilder
        > {
  @BuiltValueField(wireName: r'requisition_id')
  String get requisitionId;

  @BuiltValueField(wireName: r'reviewed_revision')
  num get reviewedRevision;

  @BuiltValueField(wireName: r'current_revision')
  num get currentRevision;

  @BuiltValueField(wireName: r'review_valid')
  bool get reviewValid;

  @BuiltValueField(wireName: r'refusal')
  RecruitmentRequisitionReviewStatusDtoRefusalEnum? get refusal;
  // enum refusalEnum {  RECRUITMENT.REQUISITION.STALE_DRAFT,  };

  RecruitmentRequisitionReviewStatusDto._();

  factory RecruitmentRequisitionReviewStatusDto([
    void updates(RecruitmentRequisitionReviewStatusDtoBuilder b),
  ]) = _$RecruitmentRequisitionReviewStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentRequisitionReviewStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentRequisitionReviewStatusDto> get serializer =>
      _$RecruitmentRequisitionReviewStatusDtoSerializer();
}

class _$RecruitmentRequisitionReviewStatusDtoSerializer
    implements PrimitiveSerializer<RecruitmentRequisitionReviewStatusDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentRequisitionReviewStatusDto,
    _$RecruitmentRequisitionReviewStatusDto,
  ];

  @override
  final String wireName = r'RecruitmentRequisitionReviewStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentRequisitionReviewStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'requisition_id';
    yield serializers.serialize(
      object.requisitionId,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_revision';
    yield serializers.serialize(
      object.reviewedRevision,
      specifiedType: const FullType(num),
    );
    yield r'current_revision';
    yield serializers.serialize(
      object.currentRevision,
      specifiedType: const FullType(num),
    );
    yield r'review_valid';
    yield serializers.serialize(
      object.reviewValid,
      specifiedType: const FullType(bool),
    );
    yield r'refusal';
    yield object.refusal == null
        ? null
        : serializers.serialize(
            object.refusal,
            specifiedType: const FullType.nullable(
              RecruitmentRequisitionReviewStatusDtoRefusalEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentRequisitionReviewStatusDto object, {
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
    required RecruitmentRequisitionReviewStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'requisition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requisitionId = valueDes;
          break;
        case r'reviewed_revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reviewedRevision = valueDes;
          break;
        case r'current_revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentRevision = valueDes;
          break;
        case r'review_valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reviewValid = valueDes;
          break;
        case r'refusal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      RecruitmentRequisitionReviewStatusDtoRefusalEnum,
                    ),
                  )
                  as RecruitmentRequisitionReviewStatusDtoRefusalEnum?;
          if (valueDes == null) continue;
          result.refusal = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentRequisitionReviewStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentRequisitionReviewStatusDtoBuilder();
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

class RecruitmentRequisitionReviewStatusDtoRefusalEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECRUITMENT.REQUISITION.STALE_DRAFT')
  static const RecruitmentRequisitionReviewStatusDtoRefusalEnum
  rECRUITMENTPeriodREQUISITIONPeriodSTALEDRAFT =
      _$recruitmentRequisitionReviewStatusDtoRefusalEnum_rECRUITMENTPeriodREQUISITIONPeriodSTALEDRAFT;

  static Serializer<RecruitmentRequisitionReviewStatusDtoRefusalEnum>
  get serializer =>
      _$recruitmentRequisitionReviewStatusDtoRefusalEnumSerializer;

  const RecruitmentRequisitionReviewStatusDtoRefusalEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentRequisitionReviewStatusDtoRefusalEnum>
  get values => _$recruitmentRequisitionReviewStatusDtoRefusalEnumValues;
  static RecruitmentRequisitionReviewStatusDtoRefusalEnum valueOf(
    String name,
  ) => _$recruitmentRequisitionReviewStatusDtoRefusalEnumValueOf(name);
}
