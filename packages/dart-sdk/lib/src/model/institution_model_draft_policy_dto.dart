//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_grading_policy_dto.dart';
import 'package:brightpath_api/src/model/institution_model_calendar_policy_dto.dart';
import 'package:brightpath_api/src/model/institution_model_age_policy_dto.dart';
import 'package:brightpath_api/src/model/institution_model_guardian_policy_dto.dart';
import 'package:brightpath_api/src/model/institution_model_attendance_policy_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_draft_policy_dto.g.dart';

/// InstitutionModelDraftPolicyDto
///
/// Properties:
/// * [intentId]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [age]
/// * [guardian]
/// * [calendar]
/// * [grading]
/// * [attendance]
/// * [baseVersionNo] - Current version_no; 0 only while no version exists.
@BuiltValue()
abstract class InstitutionModelDraftPolicyDto
    implements
        Built<InstitutionModelDraftPolicyDto,
            InstitutionModelDraftPolicyDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'age')
  InstitutionModelAgePolicyDto? get age;

  @BuiltValueField(wireName: r'guardian')
  InstitutionModelGuardianPolicyDto? get guardian;

  @BuiltValueField(wireName: r'calendar')
  InstitutionModelCalendarPolicyDto? get calendar;

  @BuiltValueField(wireName: r'grading')
  InstitutionModelGradingPolicyDto? get grading;

  @BuiltValueField(wireName: r'attendance')
  InstitutionModelAttendancePolicyDto? get attendance;

  /// Current version_no; 0 only while no version exists.
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  InstitutionModelDraftPolicyDto._();

  factory InstitutionModelDraftPolicyDto(
          [void updates(InstitutionModelDraftPolicyDtoBuilder b)]) =
      _$InstitutionModelDraftPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelDraftPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelDraftPolicyDto> get serializer =>
      _$InstitutionModelDraftPolicyDtoSerializer();
}

class _$InstitutionModelDraftPolicyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelDraftPolicyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelDraftPolicyDto,
    _$InstitutionModelDraftPolicyDto
  ];

  @override
  final String wireName = r'InstitutionModelDraftPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelDraftPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.age != null) {
      yield r'age';
      yield serializers.serialize(
        object.age,
        specifiedType: const FullType(InstitutionModelAgePolicyDto),
      );
    }
    if (object.guardian != null) {
      yield r'guardian';
      yield serializers.serialize(
        object.guardian,
        specifiedType: const FullType(InstitutionModelGuardianPolicyDto),
      );
    }
    if (object.calendar != null) {
      yield r'calendar';
      yield serializers.serialize(
        object.calendar,
        specifiedType: const FullType(InstitutionModelCalendarPolicyDto),
      );
    }
    if (object.grading != null) {
      yield r'grading';
      yield serializers.serialize(
        object.grading,
        specifiedType: const FullType(InstitutionModelGradingPolicyDto),
      );
    }
    if (object.attendance != null) {
      yield r'attendance';
      yield serializers.serialize(
        object.attendance,
        specifiedType: const FullType(InstitutionModelAttendancePolicyDto),
      );
    }
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelDraftPolicyDto object, {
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
    required InstitutionModelDraftPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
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
        case r'age':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(InstitutionModelAgePolicyDto),
          ) as InstitutionModelAgePolicyDto;
          result.age.replace(valueDes);
          break;
        case r'guardian':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(InstitutionModelGuardianPolicyDto),
          ) as InstitutionModelGuardianPolicyDto;
          result.guardian.replace(valueDes);
          break;
        case r'calendar':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(InstitutionModelCalendarPolicyDto),
          ) as InstitutionModelCalendarPolicyDto;
          result.calendar.replace(valueDes);
          break;
        case r'grading':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(InstitutionModelGradingPolicyDto),
          ) as InstitutionModelGradingPolicyDto;
          result.grading.replace(valueDes);
          break;
        case r'attendance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(InstitutionModelAttendancePolicyDto),
          ) as InstitutionModelAttendancePolicyDto;
          result.attendance.replace(valueDes);
          break;
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelDraftPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelDraftPolicyDtoBuilder();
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
