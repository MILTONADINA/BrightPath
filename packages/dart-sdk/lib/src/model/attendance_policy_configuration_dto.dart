//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/policy_session_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_policy_configuration_dto.g.dart';

/// AttendancePolicyConfigurationDto
///
/// Properties:
/// * [sessions]
/// * [statuses]
/// * [correctionWindowDays] - Whole days after commit a correction is allowed
@BuiltValue()
abstract class AttendancePolicyConfigurationDto
    implements
        Built<
          AttendancePolicyConfigurationDto,
          AttendancePolicyConfigurationDtoBuilder
        > {
  @BuiltValueField(wireName: r'sessions')
  BuiltList<PolicySessionDto> get sessions;

  @BuiltValueField(wireName: r'statuses')
  BuiltList<AttendancePolicyConfigurationDtoStatusesEnum> get statuses;
  // enum statusesEnum {  PRESENT,  ABSENT,  EXCUSED,  };

  /// Whole days after commit a correction is allowed
  @BuiltValueField(wireName: r'correction_window_days')
  num? get correctionWindowDays;

  AttendancePolicyConfigurationDto._();

  factory AttendancePolicyConfigurationDto([
    void updates(AttendancePolicyConfigurationDtoBuilder b),
  ]) = _$AttendancePolicyConfigurationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendancePolicyConfigurationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendancePolicyConfigurationDto> get serializer =>
      _$AttendancePolicyConfigurationDtoSerializer();
}

class _$AttendancePolicyConfigurationDtoSerializer
    implements PrimitiveSerializer<AttendancePolicyConfigurationDto> {
  @override
  final Iterable<Type> types = const [
    AttendancePolicyConfigurationDto,
    _$AttendancePolicyConfigurationDto,
  ];

  @override
  final String wireName = r'AttendancePolicyConfigurationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendancePolicyConfigurationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sessions';
    yield serializers.serialize(
      object.sessions,
      specifiedType: const FullType(BuiltList, [FullType(PolicySessionDto)]),
    );
    yield r'statuses';
    yield serializers.serialize(
      object.statuses,
      specifiedType: const FullType(BuiltList, [
        FullType(AttendancePolicyConfigurationDtoStatusesEnum),
      ]),
    );
    if (object.correctionWindowDays != null) {
      yield r'correction_window_days';
      yield serializers.serialize(
        object.correctionWindowDays,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendancePolicyConfigurationDto object, {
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
    required AttendancePolicyConfigurationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sessions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PolicySessionDto),
                    ]),
                  )
                  as BuiltList<PolicySessionDto>;
          result.sessions.replace(valueDes);
          break;
        case r'statuses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AttendancePolicyConfigurationDtoStatusesEnum),
                    ]),
                  )
                  as BuiltList<AttendancePolicyConfigurationDtoStatusesEnum>;
          result.statuses.replace(valueDes);
          break;
        case r'correction_window_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.correctionWindowDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendancePolicyConfigurationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendancePolicyConfigurationDtoBuilder();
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

class AttendancePolicyConfigurationDtoStatusesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const AttendancePolicyConfigurationDtoStatusesEnum PRESENT =
      _$attendancePolicyConfigurationDtoStatusesEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const AttendancePolicyConfigurationDtoStatusesEnum ABSENT =
      _$attendancePolicyConfigurationDtoStatusesEnum_ABSENT;
  @BuiltValueEnumConst(wireName: r'EXCUSED')
  static const AttendancePolicyConfigurationDtoStatusesEnum EXCUSED =
      _$attendancePolicyConfigurationDtoStatusesEnum_EXCUSED;

  static Serializer<AttendancePolicyConfigurationDtoStatusesEnum>
  get serializer => _$attendancePolicyConfigurationDtoStatusesEnumSerializer;

  const AttendancePolicyConfigurationDtoStatusesEnum._(String name)
    : super(name);

  static BuiltSet<AttendancePolicyConfigurationDtoStatusesEnum> get values =>
      _$attendancePolicyConfigurationDtoStatusesEnumValues;
  static AttendancePolicyConfigurationDtoStatusesEnum valueOf(String name) =>
      _$attendancePolicyConfigurationDtoStatusesEnumValueOf(name);
}
