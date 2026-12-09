//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_attendance_policy_dto.g.dart';

/// InstitutionModelAttendancePolicyDto
///
/// Properties:
/// * [attendanceMode]
/// * [notifyGuardianOfMinorAbsence] - Notify the guardian of a minor subject’s absence.
@BuiltValue()
abstract class InstitutionModelAttendancePolicyDto
    implements
        Built<
          InstitutionModelAttendancePolicyDto,
          InstitutionModelAttendancePolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'attendance_mode')
  InstitutionModelAttendancePolicyDtoAttendanceModeEnum? get attendanceMode;
  // enum attendanceModeEnum {  daily,  per_session,  };

  /// Notify the guardian of a minor subject’s absence.
  @BuiltValueField(wireName: r'notify_guardian_of_minor_absence')
  bool? get notifyGuardianOfMinorAbsence;

  InstitutionModelAttendancePolicyDto._();

  factory InstitutionModelAttendancePolicyDto([
    void updates(InstitutionModelAttendancePolicyDtoBuilder b),
  ]) = _$InstitutionModelAttendancePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAttendancePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAttendancePolicyDto> get serializer =>
      _$InstitutionModelAttendancePolicyDtoSerializer();
}

class _$InstitutionModelAttendancePolicyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAttendancePolicyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAttendancePolicyDto,
    _$InstitutionModelAttendancePolicyDto,
  ];

  @override
  final String wireName = r'InstitutionModelAttendancePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAttendancePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.attendanceMode != null) {
      yield r'attendance_mode';
      yield serializers.serialize(
        object.attendanceMode,
        specifiedType: const FullType(
          InstitutionModelAttendancePolicyDtoAttendanceModeEnum,
        ),
      );
    }
    if (object.notifyGuardianOfMinorAbsence != null) {
      yield r'notify_guardian_of_minor_absence';
      yield serializers.serialize(
        object.notifyGuardianOfMinorAbsence,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelAttendancePolicyDto object, {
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
    required InstitutionModelAttendancePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attendance_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAttendancePolicyDtoAttendanceModeEnum,
                    ),
                  )
                  as InstitutionModelAttendancePolicyDtoAttendanceModeEnum;
          result.attendanceMode = valueDes;
          break;
        case r'notify_guardian_of_minor_absence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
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
  InstitutionModelAttendancePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAttendancePolicyDtoBuilder();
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

class InstitutionModelAttendancePolicyDtoAttendanceModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'daily')
  static const InstitutionModelAttendancePolicyDtoAttendanceModeEnum daily =
      _$institutionModelAttendancePolicyDtoAttendanceModeEnum_daily;
  @BuiltValueEnumConst(wireName: r'per_session')
  static const InstitutionModelAttendancePolicyDtoAttendanceModeEnum
  perSession =
      _$institutionModelAttendancePolicyDtoAttendanceModeEnum_perSession;

  static Serializer<InstitutionModelAttendancePolicyDtoAttendanceModeEnum>
  get serializer =>
      _$institutionModelAttendancePolicyDtoAttendanceModeEnumSerializer;

  const InstitutionModelAttendancePolicyDtoAttendanceModeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelAttendancePolicyDtoAttendanceModeEnum>
  get values => _$institutionModelAttendancePolicyDtoAttendanceModeEnumValues;
  static InstitutionModelAttendancePolicyDtoAttendanceModeEnum valueOf(
    String name,
  ) => _$institutionModelAttendancePolicyDtoAttendanceModeEnumValueOf(name);
}
