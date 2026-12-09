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

part 'institution_model_publish_policy_dto.g.dart';

/// InstitutionModelPublishPolicyDto
///
/// Properties:
/// * [intentId]
/// * [baseVersionNo] - Current version_no, or null for the first version.
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [age]
/// * [guardian]
/// * [calendar]
/// * [grading]
/// * [attendance]
@BuiltValue()
abstract class InstitutionModelPublishPolicyDto
    implements
        Built<
          InstitutionModelPublishPolicyDto,
          InstitutionModelPublishPolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Current version_no, or null for the first version.
  @BuiltValueField(wireName: r'base_version_no')
  num? get baseVersionNo;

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

  InstitutionModelPublishPolicyDto._();

  factory InstitutionModelPublishPolicyDto([
    void updates(InstitutionModelPublishPolicyDtoBuilder b),
  ]) = _$InstitutionModelPublishPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelPublishPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelPublishPolicyDto> get serializer =>
      _$InstitutionModelPublishPolicyDtoSerializer();
}

class _$InstitutionModelPublishPolicyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelPublishPolicyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelPublishPolicyDto,
    _$InstitutionModelPublishPolicyDto,
  ];

  @override
  final String wireName = r'InstitutionModelPublishPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelPublishPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield object.baseVersionNo == null
        ? null
        : serializers.serialize(
            object.baseVersionNo,
            specifiedType: const FullType.nullable(num),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelPublishPolicyDto object, {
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
    required InstitutionModelPublishPolicyDtoBuilder result,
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
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.baseVersionNo = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'age':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InstitutionModelAgePolicyDto),
                  )
                  as InstitutionModelAgePolicyDto;
          result.age.replace(valueDes);
          break;
        case r'guardian':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelGuardianPolicyDto,
                    ),
                  )
                  as InstitutionModelGuardianPolicyDto;
          result.guardian.replace(valueDes);
          break;
        case r'calendar':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelCalendarPolicyDto,
                    ),
                  )
                  as InstitutionModelCalendarPolicyDto;
          result.calendar.replace(valueDes);
          break;
        case r'grading':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelGradingPolicyDto,
                    ),
                  )
                  as InstitutionModelGradingPolicyDto;
          result.grading.replace(valueDes);
          break;
        case r'attendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAttendancePolicyDto,
                    ),
                  )
                  as InstitutionModelAttendancePolicyDto;
          result.attendance.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelPublishPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelPublishPolicyDtoBuilder();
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
