//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_profiles_locale_journey_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_locale_admission_dto.g.dart';

/// CohortProfilesLocaleAdmissionDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [surface]
/// * [script] - ISO 15924 script code
/// * [direction]
/// * [translationKeyVersion]
/// * [untranslatedCriticalKeys] - Critical translation keys still untranslated
/// * [journeys]
/// * [reviewKind]
/// * [reviewRef]
/// * [a11yRef]
/// * [wcagLevel] - Web conformance level evidenced
@BuiltValue()
abstract class CohortProfilesLocaleAdmissionDto
    implements
        Built<
          CohortProfilesLocaleAdmissionDto,
          CohortProfilesLocaleAdmissionDtoBuilder
        > {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'surface')
  CohortProfilesLocaleAdmissionDtoSurfaceEnum get surface;
  // enum surfaceEnum {  web,  native,  };

  /// ISO 15924 script code
  @BuiltValueField(wireName: r'script')
  String get script;

  @BuiltValueField(wireName: r'direction')
  CohortProfilesLocaleAdmissionDtoDirectionEnum get direction;
  // enum directionEnum {  ltr,  rtl,  };

  @BuiltValueField(wireName: r'translation_key_version')
  String get translationKeyVersion;

  /// Critical translation keys still untranslated
  @BuiltValueField(wireName: r'untranslated_critical_keys')
  BuiltList<String> get untranslatedCriticalKeys;

  @BuiltValueField(wireName: r'journeys')
  BuiltList<CohortProfilesLocaleJourneyDto> get journeys;

  @BuiltValueField(wireName: r'review_kind')
  CohortProfilesLocaleAdmissionDtoReviewKindEnum? get reviewKind;
  // enum reviewKindEnum {  professional,  context_competent,  };

  @BuiltValueField(wireName: r'review_ref')
  String? get reviewRef;

  @BuiltValueField(wireName: r'a11y_ref')
  String? get a11yRef;

  /// Web conformance level evidenced
  @BuiltValueField(wireName: r'wcag_level')
  CohortProfilesLocaleAdmissionDtoWcagLevelEnum? get wcagLevel;
  // enum wcagLevelEnum {  WCAG_2_2_AA,  };

  CohortProfilesLocaleAdmissionDto._();

  factory CohortProfilesLocaleAdmissionDto([
    void updates(CohortProfilesLocaleAdmissionDtoBuilder b),
  ]) = _$CohortProfilesLocaleAdmissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesLocaleAdmissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesLocaleAdmissionDto> get serializer =>
      _$CohortProfilesLocaleAdmissionDtoSerializer();
}

class _$CohortProfilesLocaleAdmissionDtoSerializer
    implements PrimitiveSerializer<CohortProfilesLocaleAdmissionDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesLocaleAdmissionDto,
    _$CohortProfilesLocaleAdmissionDto,
  ];

  @override
  final String wireName = r'CohortProfilesLocaleAdmissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesLocaleAdmissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(
        CohortProfilesLocaleAdmissionDtoSurfaceEnum,
      ),
    );
    yield r'script';
    yield serializers.serialize(
      object.script,
      specifiedType: const FullType(String),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(
        CohortProfilesLocaleAdmissionDtoDirectionEnum,
      ),
    );
    yield r'translation_key_version';
    yield serializers.serialize(
      object.translationKeyVersion,
      specifiedType: const FullType(String),
    );
    yield r'untranslated_critical_keys';
    yield serializers.serialize(
      object.untranslatedCriticalKeys,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'journeys';
    yield serializers.serialize(
      object.journeys,
      specifiedType: const FullType(BuiltList, [
        FullType(CohortProfilesLocaleJourneyDto),
      ]),
    );
    if (object.reviewKind != null) {
      yield r'review_kind';
      yield serializers.serialize(
        object.reviewKind,
        specifiedType: const FullType(
          CohortProfilesLocaleAdmissionDtoReviewKindEnum,
        ),
      );
    }
    if (object.reviewRef != null) {
      yield r'review_ref';
      yield serializers.serialize(
        object.reviewRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.a11yRef != null) {
      yield r'a11y_ref';
      yield serializers.serialize(
        object.a11yRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.wcagLevel != null) {
      yield r'wcag_level';
      yield serializers.serialize(
        object.wcagLevel,
        specifiedType: const FullType(
          CohortProfilesLocaleAdmissionDtoWcagLevelEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesLocaleAdmissionDto object, {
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
    required CohortProfilesLocaleAdmissionDtoBuilder result,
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
        case r'surface':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleAdmissionDtoSurfaceEnum,
                    ),
                  )
                  as CohortProfilesLocaleAdmissionDtoSurfaceEnum;
          result.surface = valueDes;
          break;
        case r'script':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.script = valueDes;
          break;
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleAdmissionDtoDirectionEnum,
                    ),
                  )
                  as CohortProfilesLocaleAdmissionDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'translation_key_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.translationKeyVersion = valueDes;
          break;
        case r'untranslated_critical_keys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.untranslatedCriticalKeys.replace(valueDes);
          break;
        case r'journeys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CohortProfilesLocaleJourneyDto),
                    ]),
                  )
                  as BuiltList<CohortProfilesLocaleJourneyDto>;
          result.journeys.replace(valueDes);
          break;
        case r'review_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleAdmissionDtoReviewKindEnum,
                    ),
                  )
                  as CohortProfilesLocaleAdmissionDtoReviewKindEnum;
          result.reviewKind = valueDes;
          break;
        case r'review_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewRef = valueDes;
          break;
        case r'a11y_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.a11yRef = valueDes;
          break;
        case r'wcag_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleAdmissionDtoWcagLevelEnum,
                    ),
                  )
                  as CohortProfilesLocaleAdmissionDtoWcagLevelEnum;
          result.wcagLevel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesLocaleAdmissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesLocaleAdmissionDtoBuilder();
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

class CohortProfilesLocaleAdmissionDtoSurfaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'web')
  static const CohortProfilesLocaleAdmissionDtoSurfaceEnum web =
      _$cohortProfilesLocaleAdmissionDtoSurfaceEnum_web;
  @BuiltValueEnumConst(wireName: r'native')
  static const CohortProfilesLocaleAdmissionDtoSurfaceEnum native_ =
      _$cohortProfilesLocaleAdmissionDtoSurfaceEnum_native_;

  static Serializer<CohortProfilesLocaleAdmissionDtoSurfaceEnum>
  get serializer => _$cohortProfilesLocaleAdmissionDtoSurfaceEnumSerializer;

  const CohortProfilesLocaleAdmissionDtoSurfaceEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesLocaleAdmissionDtoSurfaceEnum> get values =>
      _$cohortProfilesLocaleAdmissionDtoSurfaceEnumValues;
  static CohortProfilesLocaleAdmissionDtoSurfaceEnum valueOf(String name) =>
      _$cohortProfilesLocaleAdmissionDtoSurfaceEnumValueOf(name);
}

class CohortProfilesLocaleAdmissionDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ltr')
  static const CohortProfilesLocaleAdmissionDtoDirectionEnum ltr =
      _$cohortProfilesLocaleAdmissionDtoDirectionEnum_ltr;
  @BuiltValueEnumConst(wireName: r'rtl')
  static const CohortProfilesLocaleAdmissionDtoDirectionEnum rtl =
      _$cohortProfilesLocaleAdmissionDtoDirectionEnum_rtl;

  static Serializer<CohortProfilesLocaleAdmissionDtoDirectionEnum>
  get serializer => _$cohortProfilesLocaleAdmissionDtoDirectionEnumSerializer;

  const CohortProfilesLocaleAdmissionDtoDirectionEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesLocaleAdmissionDtoDirectionEnum> get values =>
      _$cohortProfilesLocaleAdmissionDtoDirectionEnumValues;
  static CohortProfilesLocaleAdmissionDtoDirectionEnum valueOf(String name) =>
      _$cohortProfilesLocaleAdmissionDtoDirectionEnumValueOf(name);
}

class CohortProfilesLocaleAdmissionDtoReviewKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'professional')
  static const CohortProfilesLocaleAdmissionDtoReviewKindEnum professional =
      _$cohortProfilesLocaleAdmissionDtoReviewKindEnum_professional;
  @BuiltValueEnumConst(wireName: r'context_competent')
  static const CohortProfilesLocaleAdmissionDtoReviewKindEnum contextCompetent =
      _$cohortProfilesLocaleAdmissionDtoReviewKindEnum_contextCompetent;

  static Serializer<CohortProfilesLocaleAdmissionDtoReviewKindEnum>
  get serializer => _$cohortProfilesLocaleAdmissionDtoReviewKindEnumSerializer;

  const CohortProfilesLocaleAdmissionDtoReviewKindEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesLocaleAdmissionDtoReviewKindEnum> get values =>
      _$cohortProfilesLocaleAdmissionDtoReviewKindEnumValues;
  static CohortProfilesLocaleAdmissionDtoReviewKindEnum valueOf(String name) =>
      _$cohortProfilesLocaleAdmissionDtoReviewKindEnumValueOf(name);
}

class CohortProfilesLocaleAdmissionDtoWcagLevelEnum extends EnumClass {
  /// Web conformance level evidenced
  @BuiltValueEnumConst(wireName: r'WCAG_2_2_AA')
  static const CohortProfilesLocaleAdmissionDtoWcagLevelEnum wCAG22AA =
      _$cohortProfilesLocaleAdmissionDtoWcagLevelEnum_wCAG22AA;

  static Serializer<CohortProfilesLocaleAdmissionDtoWcagLevelEnum>
  get serializer => _$cohortProfilesLocaleAdmissionDtoWcagLevelEnumSerializer;

  const CohortProfilesLocaleAdmissionDtoWcagLevelEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesLocaleAdmissionDtoWcagLevelEnum> get values =>
      _$cohortProfilesLocaleAdmissionDtoWcagLevelEnumValues;
  static CohortProfilesLocaleAdmissionDtoWcagLevelEnum valueOf(String name) =>
      _$cohortProfilesLocaleAdmissionDtoWcagLevelEnumValueOf(name);
}
