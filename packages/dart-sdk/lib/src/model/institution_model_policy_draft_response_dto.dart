//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_policy_draft_response_dto.g.dart';

/// InstitutionModelPolicyDraftResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [draftNo]
/// * [baseVersionNo]
/// * [draftedBy]
/// * [createdAt]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [ageOfMajorityYears]
/// * [minorRequiresGuardian]
/// * [adultGuardianAccess]
/// * [calendarRef]
/// * [timezone]
/// * [gradingSchemeRef]
/// * [attendanceMode]
/// * [notifyGuardianOfMinorAbsence]
@BuiltValue()
abstract class InstitutionModelPolicyDraftResponseDto
    implements
        Built<InstitutionModelPolicyDraftResponseDto,
            InstitutionModelPolicyDraftResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'draft_no')
  num get draftNo;

  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'age_of_majority_years')
  num get ageOfMajorityYears;

  @BuiltValueField(wireName: r'minor_requires_guardian')
  bool get minorRequiresGuardian;

  @BuiltValueField(wireName: r'adult_guardian_access')
  String get adultGuardianAccess;

  @BuiltValueField(wireName: r'calendar_ref')
  String get calendarRef;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'grading_scheme_ref')
  String get gradingSchemeRef;

  @BuiltValueField(wireName: r'attendance_mode')
  String get attendanceMode;

  @BuiltValueField(wireName: r'notify_guardian_of_minor_absence')
  bool get notifyGuardianOfMinorAbsence;

  InstitutionModelPolicyDraftResponseDto._();

  factory InstitutionModelPolicyDraftResponseDto(
          [void updates(InstitutionModelPolicyDraftResponseDtoBuilder b)]) =
      _$InstitutionModelPolicyDraftResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelPolicyDraftResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelPolicyDraftResponseDto> get serializer =>
      _$InstitutionModelPolicyDraftResponseDtoSerializer();
}

class _$InstitutionModelPolicyDraftResponseDtoSerializer
    implements PrimitiveSerializer<InstitutionModelPolicyDraftResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelPolicyDraftResponseDto,
    _$InstitutionModelPolicyDraftResponseDto
  ];

  @override
  final String wireName = r'InstitutionModelPolicyDraftResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelPolicyDraftResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'draft_no';
    yield serializers.serialize(
      object.draftNo,
      specifiedType: const FullType(num),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'age_of_majority_years';
    yield serializers.serialize(
      object.ageOfMajorityYears,
      specifiedType: const FullType(num),
    );
    yield r'minor_requires_guardian';
    yield serializers.serialize(
      object.minorRequiresGuardian,
      specifiedType: const FullType(bool),
    );
    yield r'adult_guardian_access';
    yield serializers.serialize(
      object.adultGuardianAccess,
      specifiedType: const FullType(String),
    );
    yield r'calendar_ref';
    yield serializers.serialize(
      object.calendarRef,
      specifiedType: const FullType(String),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'grading_scheme_ref';
    yield serializers.serialize(
      object.gradingSchemeRef,
      specifiedType: const FullType(String),
    );
    yield r'attendance_mode';
    yield serializers.serialize(
      object.attendanceMode,
      specifiedType: const FullType(String),
    );
    yield r'notify_guardian_of_minor_absence';
    yield serializers.serialize(
      object.notifyGuardianOfMinorAbsence,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelPolicyDraftResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required InstitutionModelPolicyDraftResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'draft_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.draftNo = valueDes;
          break;
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'age_of_majority_years':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.ageOfMajorityYears = valueDes;
          break;
        case r'minor_requires_guardian':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.minorRequiresGuardian = valueDes;
          break;
        case r'adult_guardian_access':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.adultGuardianAccess = valueDes;
          break;
        case r'calendar_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.calendarRef = valueDes;
          break;
        case r'timezone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.timezone = valueDes;
          break;
        case r'grading_scheme_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.gradingSchemeRef = valueDes;
          break;
        case r'attendance_mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.attendanceMode = valueDes;
          break;
        case r'notify_guardian_of_minor_absence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.notifyGuardianOfMinorAbsence = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelPolicyDraftResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelPolicyDraftResponseDtoBuilder();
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
