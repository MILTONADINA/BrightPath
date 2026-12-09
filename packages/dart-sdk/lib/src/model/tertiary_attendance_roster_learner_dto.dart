//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_roster_learner_dto.g.dart';

/// TertiaryAttendanceRosterLearnerDto
///
/// Properties:
/// * [learnerId]
/// * [unitStatus]
/// * [unit]
/// * [denominator] - Null when undefined (no counted sessions)
/// * [threshold] - Fraction 0..1 from the approved policy only
/// * [pendingReason]
@BuiltValue()
abstract class TertiaryAttendanceRosterLearnerDto
    implements
        Built<
          TertiaryAttendanceRosterLearnerDto,
          TertiaryAttendanceRosterLearnerDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'unit_status')
  TertiaryAttendanceRosterLearnerDtoUnitStatusEnum get unitStatus;
  // enum unitStatusEnum {  resolved,  pending_review,  };

  @BuiltValueField(wireName: r'unit')
  TertiaryAttendanceRosterLearnerDtoUnitEnum? get unit;
  // enum unitEnum {  offering,  session,  cohort,  competency_activity,  placement,  };

  /// Null when undefined (no counted sessions)
  @BuiltValueField(wireName: r'denominator')
  num? get denominator;

  /// Fraction 0..1 from the approved policy only
  @BuiltValueField(wireName: r'threshold')
  num? get threshold;

  @BuiltValueField(wireName: r'pending_reason')
  String? get pendingReason;

  TertiaryAttendanceRosterLearnerDto._();

  factory TertiaryAttendanceRosterLearnerDto([
    void updates(TertiaryAttendanceRosterLearnerDtoBuilder b),
  ]) = _$TertiaryAttendanceRosterLearnerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceRosterLearnerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceRosterLearnerDto> get serializer =>
      _$TertiaryAttendanceRosterLearnerDtoSerializer();
}

class _$TertiaryAttendanceRosterLearnerDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceRosterLearnerDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceRosterLearnerDto,
    _$TertiaryAttendanceRosterLearnerDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceRosterLearnerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceRosterLearnerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'unit_status';
    yield serializers.serialize(
      object.unitStatus,
      specifiedType: const FullType(
        TertiaryAttendanceRosterLearnerDtoUnitStatusEnum,
      ),
    );
    yield r'unit';
    yield object.unit == null
        ? null
        : serializers.serialize(
            object.unit,
            specifiedType: const FullType.nullable(
              TertiaryAttendanceRosterLearnerDtoUnitEnum,
            ),
          );
    yield r'denominator';
    yield object.denominator == null
        ? null
        : serializers.serialize(
            object.denominator,
            specifiedType: const FullType.nullable(num),
          );
    yield r'threshold';
    yield object.threshold == null
        ? null
        : serializers.serialize(
            object.threshold,
            specifiedType: const FullType.nullable(num),
          );
    yield r'pending_reason';
    yield object.pendingReason == null
        ? null
        : serializers.serialize(
            object.pendingReason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceRosterLearnerDto object, {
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
    required TertiaryAttendanceRosterLearnerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'unit_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceRosterLearnerDtoUnitStatusEnum,
                    ),
                  )
                  as TertiaryAttendanceRosterLearnerDtoUnitStatusEnum;
          result.unitStatus = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryAttendanceRosterLearnerDtoUnitEnum,
                    ),
                  )
                  as TertiaryAttendanceRosterLearnerDtoUnitEnum?;
          if (valueDes == null) continue;
          result.unit = valueDes;
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.denominator = valueDes;
          break;
        case r'threshold':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.threshold = valueDes;
          break;
        case r'pending_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.pendingReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceRosterLearnerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceRosterLearnerDtoBuilder();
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

class TertiaryAttendanceRosterLearnerDtoUnitStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'resolved')
  static const TertiaryAttendanceRosterLearnerDtoUnitStatusEnum resolved =
      _$tertiaryAttendanceRosterLearnerDtoUnitStatusEnum_resolved;
  @BuiltValueEnumConst(wireName: r'pending_review')
  static const TertiaryAttendanceRosterLearnerDtoUnitStatusEnum pendingReview =
      _$tertiaryAttendanceRosterLearnerDtoUnitStatusEnum_pendingReview;

  static Serializer<TertiaryAttendanceRosterLearnerDtoUnitStatusEnum>
  get serializer =>
      _$tertiaryAttendanceRosterLearnerDtoUnitStatusEnumSerializer;

  const TertiaryAttendanceRosterLearnerDtoUnitStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceRosterLearnerDtoUnitStatusEnum>
  get values => _$tertiaryAttendanceRosterLearnerDtoUnitStatusEnumValues;
  static TertiaryAttendanceRosterLearnerDtoUnitStatusEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceRosterLearnerDtoUnitStatusEnumValueOf(name);
}

class TertiaryAttendanceRosterLearnerDtoUnitEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'offering')
  static const TertiaryAttendanceRosterLearnerDtoUnitEnum offering =
      _$tertiaryAttendanceRosterLearnerDtoUnitEnum_offering;
  @BuiltValueEnumConst(wireName: r'session')
  static const TertiaryAttendanceRosterLearnerDtoUnitEnum session =
      _$tertiaryAttendanceRosterLearnerDtoUnitEnum_session;
  @BuiltValueEnumConst(wireName: r'cohort')
  static const TertiaryAttendanceRosterLearnerDtoUnitEnum cohort =
      _$tertiaryAttendanceRosterLearnerDtoUnitEnum_cohort;
  @BuiltValueEnumConst(wireName: r'competency_activity')
  static const TertiaryAttendanceRosterLearnerDtoUnitEnum competencyActivity =
      _$tertiaryAttendanceRosterLearnerDtoUnitEnum_competencyActivity;
  @BuiltValueEnumConst(wireName: r'placement')
  static const TertiaryAttendanceRosterLearnerDtoUnitEnum placement =
      _$tertiaryAttendanceRosterLearnerDtoUnitEnum_placement;

  static Serializer<TertiaryAttendanceRosterLearnerDtoUnitEnum>
  get serializer => _$tertiaryAttendanceRosterLearnerDtoUnitEnumSerializer;

  const TertiaryAttendanceRosterLearnerDtoUnitEnum._(String name) : super(name);

  static BuiltSet<TertiaryAttendanceRosterLearnerDtoUnitEnum> get values =>
      _$tertiaryAttendanceRosterLearnerDtoUnitEnumValues;
  static TertiaryAttendanceRosterLearnerDtoUnitEnum valueOf(String name) =>
      _$tertiaryAttendanceRosterLearnerDtoUnitEnumValueOf(name);
}
