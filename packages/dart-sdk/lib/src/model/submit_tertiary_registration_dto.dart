//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/validated_versions_dto.dart';
import 'package:brightpath_api/src/model/tertiary_registration_accommodation_claim_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'submit_tertiary_registration_dto.g.dart';

/// SubmitTertiaryRegistrationDto
///
/// Properties:
/// * [intentId] - Idempotency key for this commit intent
/// * [studentId]
/// * [academicYearId]
/// * [semester]
/// * [baseVersion] - Number of registration aggregates the caller validated against for this learner, year and semester
/// * [offeringIds] - Course offerings requested together; all_or_none decides whether a full course refuses the whole intent
/// * [allOrNone] - Explicit all-or-none flag (FR-008). true: any full course returns 409 with per-course diagnostics and commits nothing. false: only courses with a free seat commit and every requested course gets a persisted per-course outcome, so a partial schedule never reads as complete.
/// * [validatedVersions]
/// * [accommodations] - Optional accommodation claims; an offering with no claim requires no accommodation
@BuiltValue()
abstract class SubmitTertiaryRegistrationDto
    implements
        Built<
          SubmitTertiaryRegistrationDto,
          SubmitTertiaryRegistrationDtoBuilder
        > {
  /// Idempotency key for this commit intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'semester')
  num get semester;

  /// Number of registration aggregates the caller validated against for this learner, year and semester
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Course offerings requested together; all_or_none decides whether a full course refuses the whole intent
  @BuiltValueField(wireName: r'offering_ids')
  BuiltList<String> get offeringIds;

  /// Explicit all-or-none flag (FR-008). true: any full course returns 409 with per-course diagnostics and commits nothing. false: only courses with a free seat commit and every requested course gets a persisted per-course outcome, so a partial schedule never reads as complete.
  @BuiltValueField(wireName: r'all_or_none')
  bool get allOrNone;

  @BuiltValueField(wireName: r'validated_versions')
  ValidatedVersionsDto get validatedVersions;

  /// Optional accommodation claims; an offering with no claim requires no accommodation
  @BuiltValueField(wireName: r'accommodations')
  BuiltList<TertiaryRegistrationAccommodationClaimDto>? get accommodations;

  SubmitTertiaryRegistrationDto._();

  factory SubmitTertiaryRegistrationDto([
    void updates(SubmitTertiaryRegistrationDtoBuilder b),
  ]) = _$SubmitTertiaryRegistrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubmitTertiaryRegistrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubmitTertiaryRegistrationDto> get serializer =>
      _$SubmitTertiaryRegistrationDtoSerializer();
}

class _$SubmitTertiaryRegistrationDtoSerializer
    implements PrimitiveSerializer<SubmitTertiaryRegistrationDto> {
  @override
  final Iterable<Type> types = const [
    SubmitTertiaryRegistrationDto,
    _$SubmitTertiaryRegistrationDto,
  ];

  @override
  final String wireName = r'SubmitTertiaryRegistrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubmitTertiaryRegistrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'semester';
    yield serializers.serialize(
      object.semester,
      specifiedType: const FullType(num),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'offering_ids';
    yield serializers.serialize(
      object.offeringIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'all_or_none';
    yield serializers.serialize(
      object.allOrNone,
      specifiedType: const FullType(bool),
    );
    yield r'validated_versions';
    yield serializers.serialize(
      object.validatedVersions,
      specifiedType: const FullType(ValidatedVersionsDto),
    );
    if (object.accommodations != null) {
      yield r'accommodations';
      yield serializers.serialize(
        object.accommodations,
        specifiedType: const FullType(BuiltList, [
          FullType(TertiaryRegistrationAccommodationClaimDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SubmitTertiaryRegistrationDto object, {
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
    required SubmitTertiaryRegistrationDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'semester':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.semester = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'offering_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.offeringIds.replace(valueDes);
          break;
        case r'all_or_none':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allOrNone = valueDes;
          break;
        case r'validated_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ValidatedVersionsDto),
                  )
                  as ValidatedVersionsDto;
          result.validatedVersions.replace(valueDes);
          break;
        case r'accommodations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryRegistrationAccommodationClaimDto),
                    ]),
                  )
                  as BuiltList<TertiaryRegistrationAccommodationClaimDto>;
          result.accommodations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubmitTertiaryRegistrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubmitTertiaryRegistrationDtoBuilder();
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
