//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_standing_appeal_event_response_dto.g.dart';

/// AcademicStandingAppealEventResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [decisionId]
/// * [intentId]
/// * [kind]
/// * [appealId] - The filed appeal this outcome answers; null on a filed row
/// * [filedAfterDeadline]
/// * [deadlineExceptionReason]
/// * [outcome]
/// * [reason]
/// * [actorId]
/// * [recordedAt]
@BuiltValue()
abstract class AcademicStandingAppealEventResponseDto
    implements
        Built<
          AcademicStandingAppealEventResponseDto,
          AcademicStandingAppealEventResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  AcademicStandingAppealEventResponseDtoKindEnum get kind;
  // enum kindEnum {  filed,  outcome,  };

  /// The filed appeal this outcome answers; null on a filed row
  @BuiltValueField(wireName: r'appeal_id')
  String? get appealId;

  @BuiltValueField(wireName: r'filed_after_deadline')
  bool get filedAfterDeadline;

  @BuiltValueField(wireName: r'deadline_exception_reason')
  String? get deadlineExceptionReason;

  @BuiltValueField(wireName: r'outcome')
  AcademicStandingAppealEventResponseDtoOutcomeEnum? get outcome;
  // enum outcomeEnum {  upheld,  overturned,  };

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  AcademicStandingAppealEventResponseDto._();

  factory AcademicStandingAppealEventResponseDto([
    void updates(AcademicStandingAppealEventResponseDtoBuilder b),
  ]) = _$AcademicStandingAppealEventResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStandingAppealEventResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStandingAppealEventResponseDto> get serializer =>
      _$AcademicStandingAppealEventResponseDtoSerializer();
}

class _$AcademicStandingAppealEventResponseDtoSerializer
    implements PrimitiveSerializer<AcademicStandingAppealEventResponseDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStandingAppealEventResponseDto,
    _$AcademicStandingAppealEventResponseDto,
  ];

  @override
  final String wireName = r'AcademicStandingAppealEventResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStandingAppealEventResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        AcademicStandingAppealEventResponseDtoKindEnum,
      ),
    );
    yield r'appeal_id';
    yield object.appealId == null
        ? null
        : serializers.serialize(
            object.appealId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'filed_after_deadline';
    yield serializers.serialize(
      object.filedAfterDeadline,
      specifiedType: const FullType(bool),
    );
    yield r'deadline_exception_reason';
    yield object.deadlineExceptionReason == null
        ? null
        : serializers.serialize(
            object.deadlineExceptionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'outcome';
    yield object.outcome == null
        ? null
        : serializers.serialize(
            object.outcome,
            specifiedType: const FullType.nullable(
              AcademicStandingAppealEventResponseDtoOutcomeEnum,
            ),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStandingAppealEventResponseDto object, {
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
    required AcademicStandingAppealEventResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicStandingAppealEventResponseDtoKindEnum,
                    ),
                  )
                  as AcademicStandingAppealEventResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'appeal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealId = valueDes;
          break;
        case r'filed_after_deadline':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.filedAfterDeadline = valueDes;
          break;
        case r'deadline_exception_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deadlineExceptionReason = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AcademicStandingAppealEventResponseDtoOutcomeEnum,
                    ),
                  )
                  as AcademicStandingAppealEventResponseDtoOutcomeEnum?;
          if (valueDes == null) continue;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicStandingAppealEventResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStandingAppealEventResponseDtoBuilder();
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

class AcademicStandingAppealEventResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'filed')
  static const AcademicStandingAppealEventResponseDtoKindEnum filed =
      _$academicStandingAppealEventResponseDtoKindEnum_filed;
  @BuiltValueEnumConst(wireName: r'outcome')
  static const AcademicStandingAppealEventResponseDtoKindEnum outcome =
      _$academicStandingAppealEventResponseDtoKindEnum_outcome;

  static Serializer<AcademicStandingAppealEventResponseDtoKindEnum>
  get serializer => _$academicStandingAppealEventResponseDtoKindEnumSerializer;

  const AcademicStandingAppealEventResponseDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<AcademicStandingAppealEventResponseDtoKindEnum> get values =>
      _$academicStandingAppealEventResponseDtoKindEnumValues;
  static AcademicStandingAppealEventResponseDtoKindEnum valueOf(String name) =>
      _$academicStandingAppealEventResponseDtoKindEnumValueOf(name);
}

class AcademicStandingAppealEventResponseDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const AcademicStandingAppealEventResponseDtoOutcomeEnum upheld =
      _$academicStandingAppealEventResponseDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'overturned')
  static const AcademicStandingAppealEventResponseDtoOutcomeEnum overturned =
      _$academicStandingAppealEventResponseDtoOutcomeEnum_overturned;

  static Serializer<AcademicStandingAppealEventResponseDtoOutcomeEnum>
  get serializer =>
      _$academicStandingAppealEventResponseDtoOutcomeEnumSerializer;

  const AcademicStandingAppealEventResponseDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AcademicStandingAppealEventResponseDtoOutcomeEnum>
  get values => _$academicStandingAppealEventResponseDtoOutcomeEnumValues;
  static AcademicStandingAppealEventResponseDtoOutcomeEnum valueOf(
    String name,
  ) => _$academicStandingAppealEventResponseDtoOutcomeEnumValueOf(name);
}
