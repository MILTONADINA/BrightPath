//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_review_dto.g.dart';

/// AlumniMentorshipReviewDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion] - Proposal version (compare-and-set)
/// * [conflict]
/// * [suitability]
/// * [disclosure]
/// * [consent]
/// * [decision]
/// * [reason]
/// * [windowEnd] - Relationship window end (bounded relationship)
@BuiltValue()
abstract class AlumniMentorshipReviewDto
    implements
        Built<AlumniMentorshipReviewDto, AlumniMentorshipReviewDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Proposal version (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'conflict')
  AlumniMentorshipReviewDtoConflictEnum get conflict;
  // enum conflictEnum {  CLEAR,  FLAGGED,  };

  @BuiltValueField(wireName: r'suitability')
  AlumniMentorshipReviewDtoSuitabilityEnum get suitability;
  // enum suitabilityEnum {  SUITABLE,  UNSUITABLE,  };

  @BuiltValueField(wireName: r'disclosure')
  AlumniMentorshipReviewDtoDisclosureEnum get disclosure;
  // enum disclosureEnum {  COMPLETE,  INCOMPLETE,  };

  @BuiltValueField(wireName: r'consent')
  AlumniMentorshipReviewDtoConsentEnum get consent;
  // enum consentEnum {  CONFIRMED,  MISSING,  };

  @BuiltValueField(wireName: r'decision')
  AlumniMentorshipReviewDtoDecisionEnum get decision;
  // enum decisionEnum {  APPROVED,  REJECTED,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Relationship window end (bounded relationship)
  @BuiltValueField(wireName: r'window_end')
  String get windowEnd;

  AlumniMentorshipReviewDto._();

  factory AlumniMentorshipReviewDto([
    void updates(AlumniMentorshipReviewDtoBuilder b),
  ]) = _$AlumniMentorshipReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipReviewDto> get serializer =>
      _$AlumniMentorshipReviewDtoSerializer();
}

class _$AlumniMentorshipReviewDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipReviewDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipReviewDto,
    _$AlumniMentorshipReviewDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'conflict';
    yield serializers.serialize(
      object.conflict,
      specifiedType: const FullType(AlumniMentorshipReviewDtoConflictEnum),
    );
    yield r'suitability';
    yield serializers.serialize(
      object.suitability,
      specifiedType: const FullType(AlumniMentorshipReviewDtoSuitabilityEnum),
    );
    yield r'disclosure';
    yield serializers.serialize(
      object.disclosure,
      specifiedType: const FullType(AlumniMentorshipReviewDtoDisclosureEnum),
    );
    yield r'consent';
    yield serializers.serialize(
      object.consent,
      specifiedType: const FullType(AlumniMentorshipReviewDtoConsentEnum),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(AlumniMentorshipReviewDtoDecisionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipReviewDto object, {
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
    required AlumniMentorshipReviewDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'conflict':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipReviewDtoConflictEnum,
                    ),
                  )
                  as AlumniMentorshipReviewDtoConflictEnum;
          result.conflict = valueDes;
          break;
        case r'suitability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipReviewDtoSuitabilityEnum,
                    ),
                  )
                  as AlumniMentorshipReviewDtoSuitabilityEnum;
          result.suitability = valueDes;
          break;
        case r'disclosure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipReviewDtoDisclosureEnum,
                    ),
                  )
                  as AlumniMentorshipReviewDtoDisclosureEnum;
          result.disclosure = valueDes;
          break;
        case r'consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipReviewDtoConsentEnum,
                    ),
                  )
                  as AlumniMentorshipReviewDtoConsentEnum;
          result.consent = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipReviewDtoDecisionEnum,
                    ),
                  )
                  as AlumniMentorshipReviewDtoDecisionEnum;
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
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowEnd = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipReviewDtoBuilder();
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

class AlumniMentorshipReviewDtoConflictEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CLEAR')
  static const AlumniMentorshipReviewDtoConflictEnum CLEAR =
      _$alumniMentorshipReviewDtoConflictEnum_CLEAR;
  @BuiltValueEnumConst(wireName: r'FLAGGED')
  static const AlumniMentorshipReviewDtoConflictEnum FLAGGED =
      _$alumniMentorshipReviewDtoConflictEnum_FLAGGED;

  static Serializer<AlumniMentorshipReviewDtoConflictEnum> get serializer =>
      _$alumniMentorshipReviewDtoConflictEnumSerializer;

  const AlumniMentorshipReviewDtoConflictEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipReviewDtoConflictEnum> get values =>
      _$alumniMentorshipReviewDtoConflictEnumValues;
  static AlumniMentorshipReviewDtoConflictEnum valueOf(String name) =>
      _$alumniMentorshipReviewDtoConflictEnumValueOf(name);
}

class AlumniMentorshipReviewDtoSuitabilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUITABLE')
  static const AlumniMentorshipReviewDtoSuitabilityEnum SUITABLE =
      _$alumniMentorshipReviewDtoSuitabilityEnum_SUITABLE;
  @BuiltValueEnumConst(wireName: r'UNSUITABLE')
  static const AlumniMentorshipReviewDtoSuitabilityEnum UNSUITABLE =
      _$alumniMentorshipReviewDtoSuitabilityEnum_UNSUITABLE;

  static Serializer<AlumniMentorshipReviewDtoSuitabilityEnum> get serializer =>
      _$alumniMentorshipReviewDtoSuitabilityEnumSerializer;

  const AlumniMentorshipReviewDtoSuitabilityEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipReviewDtoSuitabilityEnum> get values =>
      _$alumniMentorshipReviewDtoSuitabilityEnumValues;
  static AlumniMentorshipReviewDtoSuitabilityEnum valueOf(String name) =>
      _$alumniMentorshipReviewDtoSuitabilityEnumValueOf(name);
}

class AlumniMentorshipReviewDtoDisclosureEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const AlumniMentorshipReviewDtoDisclosureEnum COMPLETE =
      _$alumniMentorshipReviewDtoDisclosureEnum_COMPLETE;
  @BuiltValueEnumConst(wireName: r'INCOMPLETE')
  static const AlumniMentorshipReviewDtoDisclosureEnum INCOMPLETE =
      _$alumniMentorshipReviewDtoDisclosureEnum_INCOMPLETE;

  static Serializer<AlumniMentorshipReviewDtoDisclosureEnum> get serializer =>
      _$alumniMentorshipReviewDtoDisclosureEnumSerializer;

  const AlumniMentorshipReviewDtoDisclosureEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipReviewDtoDisclosureEnum> get values =>
      _$alumniMentorshipReviewDtoDisclosureEnumValues;
  static AlumniMentorshipReviewDtoDisclosureEnum valueOf(String name) =>
      _$alumniMentorshipReviewDtoDisclosureEnumValueOf(name);
}

class AlumniMentorshipReviewDtoConsentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRMED')
  static const AlumniMentorshipReviewDtoConsentEnum CONFIRMED =
      _$alumniMentorshipReviewDtoConsentEnum_CONFIRMED;
  @BuiltValueEnumConst(wireName: r'MISSING')
  static const AlumniMentorshipReviewDtoConsentEnum MISSING =
      _$alumniMentorshipReviewDtoConsentEnum_MISSING;

  static Serializer<AlumniMentorshipReviewDtoConsentEnum> get serializer =>
      _$alumniMentorshipReviewDtoConsentEnumSerializer;

  const AlumniMentorshipReviewDtoConsentEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipReviewDtoConsentEnum> get values =>
      _$alumniMentorshipReviewDtoConsentEnumValues;
  static AlumniMentorshipReviewDtoConsentEnum valueOf(String name) =>
      _$alumniMentorshipReviewDtoConsentEnumValueOf(name);
}

class AlumniMentorshipReviewDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const AlumniMentorshipReviewDtoDecisionEnum APPROVED =
      _$alumniMentorshipReviewDtoDecisionEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const AlumniMentorshipReviewDtoDecisionEnum REJECTED =
      _$alumniMentorshipReviewDtoDecisionEnum_REJECTED;

  static Serializer<AlumniMentorshipReviewDtoDecisionEnum> get serializer =>
      _$alumniMentorshipReviewDtoDecisionEnumSerializer;

  const AlumniMentorshipReviewDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipReviewDtoDecisionEnum> get values =>
      _$alumniMentorshipReviewDtoDecisionEnumValues;
  static AlumniMentorshipReviewDtoDecisionEnum valueOf(String name) =>
      _$alumniMentorshipReviewDtoDecisionEnumValueOf(name);
}
