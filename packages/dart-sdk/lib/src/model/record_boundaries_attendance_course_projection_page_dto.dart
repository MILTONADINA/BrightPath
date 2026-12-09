//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundaries_attendance_period_dto.dart';
import 'package:brightpath_api/src/model/record_boundaries_attendance_policy_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundaries_attendance_course_projection_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_attendance_course_projection_page_dto.g.dart';

/// RecordBoundariesAttendanceCourseProjectionPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [period]
/// * [timezone]
/// * [policyVersion]
/// * [decisionUse]
@BuiltValue()
abstract class RecordBoundariesAttendanceCourseProjectionPageDto
    implements
        Built<
          RecordBoundariesAttendanceCourseProjectionPageDto,
          RecordBoundariesAttendanceCourseProjectionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<RecordBoundariesAttendanceCourseProjectionDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'period')
  RecordBoundariesAttendancePeriodDto get period;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'policy_version')
  RecordBoundariesAttendancePolicyVersionDto? get policyVersion;

  @BuiltValueField(wireName: r'decision_use')
  RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum
  get decisionUse;
  // enum decisionUseEnum {  NONE,  };

  RecordBoundariesAttendanceCourseProjectionPageDto._();

  factory RecordBoundariesAttendanceCourseProjectionPageDto([
    void updates(RecordBoundariesAttendanceCourseProjectionPageDtoBuilder b),
  ]) = _$RecordBoundariesAttendanceCourseProjectionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesAttendanceCourseProjectionPageDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesAttendanceCourseProjectionPageDto>
  get serializer =>
      _$RecordBoundariesAttendanceCourseProjectionPageDtoSerializer();
}

class _$RecordBoundariesAttendanceCourseProjectionPageDtoSerializer
    implements
        PrimitiveSerializer<RecordBoundariesAttendanceCourseProjectionPageDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesAttendanceCourseProjectionPageDto,
    _$RecordBoundariesAttendanceCourseProjectionPageDto,
  ];

  @override
  final String wireName = r'RecordBoundariesAttendanceCourseProjectionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesAttendanceCourseProjectionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundariesAttendanceCourseProjectionDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'period';
    yield serializers.serialize(
      object.period,
      specifiedType: const FullType(RecordBoundariesAttendancePeriodDto),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(
              RecordBoundariesAttendancePolicyVersionDto,
            ),
          );
    yield r'decision_use';
    yield serializers.serialize(
      object.decisionUse,
      specifiedType: const FullType(
        RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesAttendanceCourseProjectionPageDto object, {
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
    required RecordBoundariesAttendanceCourseProjectionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordBoundariesAttendanceCourseProjectionDto),
                    ]),
                  )
                  as BuiltList<RecordBoundariesAttendanceCourseProjectionDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendancePeriodDto,
                    ),
                  )
                  as RecordBoundariesAttendancePeriodDto;
          result.period.replace(valueDes);
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      RecordBoundariesAttendancePolicyVersionDto,
                    ),
                  )
                  as RecordBoundariesAttendancePolicyVersionDto?;
          if (valueDes == null) continue;
          result.policyVersion.replace(valueDes);
          break;
        case r'decision_use':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum;
          result.decisionUse = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesAttendanceCourseProjectionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesAttendanceCourseProjectionPageDtoBuilder();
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

class RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NONE')
  static const RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum
  NONE =
      _$recordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum_NONE;

  static Serializer<
    RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum
  >
  get serializer =>
      _$recordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnumSerializer;

  const RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum
  >
  get values =>
      _$recordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnumValues;
  static RecordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnum
  valueOf(String name) =>
      _$recordBoundariesAttendanceCourseProjectionPageDtoDecisionUseEnumValueOf(
        name,
      );
}
