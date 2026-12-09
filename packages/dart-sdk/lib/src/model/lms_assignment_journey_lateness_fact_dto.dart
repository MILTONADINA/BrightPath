//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_lateness_fact_dto.g.dart';

/// LmsAssignmentJourneyLatenessFactDto
///
/// Properties:
/// * [factVersion]
/// * [receiptAt] - Authoritative server receipt instant (UTC)
/// * [schoolLocalReceipt] - Receipt rendered in the school time zone at recording time
/// * [versionId] - Assignment version the attempt was bound to
/// * [versionNo]
/// * [extensionVersion] - Extension version in force, if any
/// * [classification]
/// * [reviewState]
/// * [reviewOutcome]
/// * [reasonCode]
/// * [recordedAt]
@BuiltValue()
abstract class LmsAssignmentJourneyLatenessFactDto
    implements
        Built<
          LmsAssignmentJourneyLatenessFactDto,
          LmsAssignmentJourneyLatenessFactDtoBuilder
        > {
  @BuiltValueField(wireName: r'factVersion')
  num get factVersion;

  /// Authoritative server receipt instant (UTC)
  @BuiltValueField(wireName: r'receiptAt')
  DateTime get receiptAt;

  /// Receipt rendered in the school time zone at recording time
  @BuiltValueField(wireName: r'schoolLocalReceipt')
  String get schoolLocalReceipt;

  /// Assignment version the attempt was bound to
  @BuiltValueField(wireName: r'versionId')
  String get versionId;

  @BuiltValueField(wireName: r'versionNo')
  num? get versionNo;

  /// Extension version in force, if any
  @BuiltValueField(wireName: r'extensionVersion')
  num? get extensionVersion;

  @BuiltValueField(wireName: r'classification')
  LmsAssignmentJourneyLatenessFactDtoClassificationEnum get classification;
  // enum classificationEnum {  ON_TIME,  LATE,  WITHIN_EXTENSION,  REVIEW_REQUIRED,  };

  @BuiltValueField(wireName: r'reviewState')
  LmsAssignmentJourneyLatenessFactDtoReviewStateEnum get reviewState;
  // enum reviewStateEnum {  NONE,  OPEN,  REVIEWED,  };

  @BuiltValueField(wireName: r'reviewOutcome')
  LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum? get reviewOutcome;
  // enum reviewOutcomeEnum {  ACCEPT,  ACCEPT_WITH_EXTENSION,  APPLY_POLICY,  REFER,  };

  @BuiltValueField(wireName: r'reasonCode')
  String? get reasonCode;

  @BuiltValueField(wireName: r'recordedAt')
  DateTime get recordedAt;

  LmsAssignmentJourneyLatenessFactDto._();

  factory LmsAssignmentJourneyLatenessFactDto([
    void updates(LmsAssignmentJourneyLatenessFactDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLatenessFactDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLatenessFactDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLatenessFactDto> get serializer =>
      _$LmsAssignmentJourneyLatenessFactDtoSerializer();
}

class _$LmsAssignmentJourneyLatenessFactDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLatenessFactDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLatenessFactDto,
    _$LmsAssignmentJourneyLatenessFactDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLatenessFactDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLatenessFactDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factVersion';
    yield serializers.serialize(
      object.factVersion,
      specifiedType: const FullType(num),
    );
    yield r'receiptAt';
    yield serializers.serialize(
      object.receiptAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'schoolLocalReceipt';
    yield serializers.serialize(
      object.schoolLocalReceipt,
      specifiedType: const FullType(String),
    );
    yield r'versionId';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'versionNo';
    yield object.versionNo == null
        ? null
        : serializers.serialize(
            object.versionNo,
            specifiedType: const FullType.nullable(num),
          );
    yield r'extensionVersion';
    yield object.extensionVersion == null
        ? null
        : serializers.serialize(
            object.extensionVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'classification';
    yield serializers.serialize(
      object.classification,
      specifiedType: const FullType(
        LmsAssignmentJourneyLatenessFactDtoClassificationEnum,
      ),
    );
    yield r'reviewState';
    yield serializers.serialize(
      object.reviewState,
      specifiedType: const FullType(
        LmsAssignmentJourneyLatenessFactDtoReviewStateEnum,
      ),
    );
    yield r'reviewOutcome';
    yield object.reviewOutcome == null
        ? null
        : serializers.serialize(
            object.reviewOutcome,
            specifiedType: const FullType.nullable(
              LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum,
            ),
          );
    yield r'reasonCode';
    yield object.reasonCode == null
        ? null
        : serializers.serialize(
            object.reasonCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recordedAt';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLatenessFactDto object, {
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
    required LmsAssignmentJourneyLatenessFactDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.factVersion = valueDes;
          break;
        case r'receiptAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receiptAt = valueDes;
          break;
        case r'schoolLocalReceipt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolLocalReceipt = valueDes;
          break;
        case r'versionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.versionId = valueDes;
          break;
        case r'versionNo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.versionNo = valueDes;
          break;
        case r'extensionVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.extensionVersion = valueDes;
          break;
        case r'classification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLatenessFactDtoClassificationEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLatenessFactDtoClassificationEnum;
          result.classification = valueDes;
          break;
        case r'reviewState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLatenessFactDtoReviewStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLatenessFactDtoReviewStateEnum;
          result.reviewState = valueDes;
          break;
        case r'reviewOutcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum?;
          if (valueDes == null) continue;
          result.reviewOutcome = valueDes;
          break;
        case r'reasonCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reasonCode = valueDes;
          break;
        case r'recordedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLatenessFactDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLatenessFactDtoBuilder();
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

class LmsAssignmentJourneyLatenessFactDtoClassificationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ON_TIME')
  static const LmsAssignmentJourneyLatenessFactDtoClassificationEnum ON_TIME =
      _$lmsAssignmentJourneyLatenessFactDtoClassificationEnum_ON_TIME;
  @BuiltValueEnumConst(wireName: r'LATE')
  static const LmsAssignmentJourneyLatenessFactDtoClassificationEnum LATE =
      _$lmsAssignmentJourneyLatenessFactDtoClassificationEnum_LATE;
  @BuiltValueEnumConst(wireName: r'WITHIN_EXTENSION')
  static const LmsAssignmentJourneyLatenessFactDtoClassificationEnum
  WITHIN_EXTENSION =
      _$lmsAssignmentJourneyLatenessFactDtoClassificationEnum_WITHIN_EXTENSION;
  @BuiltValueEnumConst(wireName: r'REVIEW_REQUIRED')
  static const LmsAssignmentJourneyLatenessFactDtoClassificationEnum
  REVIEW_REQUIRED =
      _$lmsAssignmentJourneyLatenessFactDtoClassificationEnum_REVIEW_REQUIRED;

  static Serializer<LmsAssignmentJourneyLatenessFactDtoClassificationEnum>
  get serializer =>
      _$lmsAssignmentJourneyLatenessFactDtoClassificationEnumSerializer;

  const LmsAssignmentJourneyLatenessFactDtoClassificationEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLatenessFactDtoClassificationEnum>
  get values => _$lmsAssignmentJourneyLatenessFactDtoClassificationEnumValues;
  static LmsAssignmentJourneyLatenessFactDtoClassificationEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLatenessFactDtoClassificationEnumValueOf(name);
}

class LmsAssignmentJourneyLatenessFactDtoReviewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NONE')
  static const LmsAssignmentJourneyLatenessFactDtoReviewStateEnum NONE =
      _$lmsAssignmentJourneyLatenessFactDtoReviewStateEnum_NONE;
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const LmsAssignmentJourneyLatenessFactDtoReviewStateEnum OPEN =
      _$lmsAssignmentJourneyLatenessFactDtoReviewStateEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'REVIEWED')
  static const LmsAssignmentJourneyLatenessFactDtoReviewStateEnum REVIEWED =
      _$lmsAssignmentJourneyLatenessFactDtoReviewStateEnum_REVIEWED;

  static Serializer<LmsAssignmentJourneyLatenessFactDtoReviewStateEnum>
  get serializer =>
      _$lmsAssignmentJourneyLatenessFactDtoReviewStateEnumSerializer;

  const LmsAssignmentJourneyLatenessFactDtoReviewStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLatenessFactDtoReviewStateEnum>
  get values => _$lmsAssignmentJourneyLatenessFactDtoReviewStateEnumValues;
  static LmsAssignmentJourneyLatenessFactDtoReviewStateEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLatenessFactDtoReviewStateEnumValueOf(name);
}

class LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPT')
  static const LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum ACCEPT =
      _$lmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum_ACCEPT;
  @BuiltValueEnumConst(wireName: r'ACCEPT_WITH_EXTENSION')
  static const LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum
  ACCEPT_WITH_EXTENSION =
      _$lmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum_ACCEPT_WITH_EXTENSION;
  @BuiltValueEnumConst(wireName: r'APPLY_POLICY')
  static const LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum
  APPLY_POLICY =
      _$lmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum_APPLY_POLICY;
  @BuiltValueEnumConst(wireName: r'REFER')
  static const LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum REFER =
      _$lmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum_REFER;

  static Serializer<LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum>
  get serializer =>
      _$lmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnumSerializer;

  const LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum>
  get values => _$lmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnumValues;
  static LmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLatenessFactDtoReviewOutcomeEnumValueOf(name);
}
