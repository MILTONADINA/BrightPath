//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_standing_decision_response_dto.g.dart';

/// AcademicStandingDecisionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [intentId]
/// * [reason]
/// * [decisionNo]
/// * [standingCode]
/// * [programmeRuleRef]
/// * [evidenceRef]
/// * [noticeIssuedAt]
/// * [appealDeadline]
/// * [decidedBy]
/// * [decidedAt]
@BuiltValue()
abstract class AcademicStandingDecisionResponseDto
    implements
        Built<
          AcademicStandingDecisionResponseDto,
          AcademicStandingDecisionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'decision_no')
  num get decisionNo;

  @BuiltValueField(wireName: r'standing_code')
  AcademicStandingDecisionResponseDtoStandingCodeEnum get standingCode;
  // enum standingCodeEnum {  good_standing,  reduced_load,  probation,  support_action,  discontinuation,  };

  @BuiltValueField(wireName: r'programme_rule_ref')
  String get programmeRuleRef;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'notice_issued_at')
  DateTime get noticeIssuedAt;

  @BuiltValueField(wireName: r'appeal_deadline')
  DateTime get appealDeadline;

  @BuiltValueField(wireName: r'decided_by')
  String get decidedBy;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  AcademicStandingDecisionResponseDto._();

  factory AcademicStandingDecisionResponseDto([
    void updates(AcademicStandingDecisionResponseDtoBuilder b),
  ]) = _$AcademicStandingDecisionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStandingDecisionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStandingDecisionResponseDto> get serializer =>
      _$AcademicStandingDecisionResponseDtoSerializer();
}

class _$AcademicStandingDecisionResponseDtoSerializer
    implements PrimitiveSerializer<AcademicStandingDecisionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStandingDecisionResponseDto,
    _$AcademicStandingDecisionResponseDto,
  ];

  @override
  final String wireName = r'AcademicStandingDecisionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStandingDecisionResponseDto object, {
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
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'decision_no';
    yield serializers.serialize(
      object.decisionNo,
      specifiedType: const FullType(num),
    );
    yield r'standing_code';
    yield serializers.serialize(
      object.standingCode,
      specifiedType: const FullType(
        AcademicStandingDecisionResponseDtoStandingCodeEnum,
      ),
    );
    yield r'programme_rule_ref';
    yield serializers.serialize(
      object.programmeRuleRef,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'notice_issued_at';
    yield serializers.serialize(
      object.noticeIssuedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'appeal_deadline';
    yield serializers.serialize(
      object.appealDeadline,
      specifiedType: const FullType(DateTime),
    );
    yield r'decided_by';
    yield serializers.serialize(
      object.decidedBy,
      specifiedType: const FullType(String),
    );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStandingDecisionResponseDto object, {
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
    required AcademicStandingDecisionResponseDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'decision_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.decisionNo = valueDes;
          break;
        case r'standing_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicStandingDecisionResponseDtoStandingCodeEnum,
                    ),
                  )
                  as AcademicStandingDecisionResponseDtoStandingCodeEnum;
          result.standingCode = valueDes;
          break;
        case r'programme_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeRuleRef = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'notice_issued_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.noticeIssuedAt = valueDes;
          break;
        case r'appeal_deadline':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.appealDeadline = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decidedBy = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicStandingDecisionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStandingDecisionResponseDtoBuilder();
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

class AcademicStandingDecisionResponseDtoStandingCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'good_standing')
  static const AcademicStandingDecisionResponseDtoStandingCodeEnum
  goodStanding =
      _$academicStandingDecisionResponseDtoStandingCodeEnum_goodStanding;
  @BuiltValueEnumConst(wireName: r'reduced_load')
  static const AcademicStandingDecisionResponseDtoStandingCodeEnum reducedLoad =
      _$academicStandingDecisionResponseDtoStandingCodeEnum_reducedLoad;
  @BuiltValueEnumConst(wireName: r'probation')
  static const AcademicStandingDecisionResponseDtoStandingCodeEnum probation =
      _$academicStandingDecisionResponseDtoStandingCodeEnum_probation;
  @BuiltValueEnumConst(wireName: r'support_action')
  static const AcademicStandingDecisionResponseDtoStandingCodeEnum
  supportAction =
      _$academicStandingDecisionResponseDtoStandingCodeEnum_supportAction;
  @BuiltValueEnumConst(wireName: r'discontinuation')
  static const AcademicStandingDecisionResponseDtoStandingCodeEnum
  discontinuation =
      _$academicStandingDecisionResponseDtoStandingCodeEnum_discontinuation;

  static Serializer<AcademicStandingDecisionResponseDtoStandingCodeEnum>
  get serializer =>
      _$academicStandingDecisionResponseDtoStandingCodeEnumSerializer;

  const AcademicStandingDecisionResponseDtoStandingCodeEnum._(String name)
    : super(name);

  static BuiltSet<AcademicStandingDecisionResponseDtoStandingCodeEnum>
  get values => _$academicStandingDecisionResponseDtoStandingCodeEnumValues;
  static AcademicStandingDecisionResponseDtoStandingCodeEnum valueOf(
    String name,
  ) => _$academicStandingDecisionResponseDtoStandingCodeEnumValueOf(name);
}
