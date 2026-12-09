//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_standing_decision_dto.g.dart';

/// CreateStandingDecisionDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [studentId]
/// * [standingCode]
/// * [programmeRuleRef] - Programme rule the decision applies
/// * [evidenceRef] - Reference to the evidence relied on
/// * [reason]
/// * [noticeIssuedAt] - When notice of the decision was issued
/// * [appealDeadline] - Appeal deadline (after the notice)
@BuiltValue()
abstract class CreateStandingDecisionDto
    implements
        Built<CreateStandingDecisionDto, CreateStandingDecisionDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'standing_code')
  CreateStandingDecisionDtoStandingCodeEnum get standingCode;
  // enum standingCodeEnum {  good_standing,  reduced_load,  probation,  support_action,  discontinuation,  };

  /// Programme rule the decision applies
  @BuiltValueField(wireName: r'programme_rule_ref')
  String get programmeRuleRef;

  /// Reference to the evidence relied on
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// When notice of the decision was issued
  @BuiltValueField(wireName: r'notice_issued_at')
  DateTime get noticeIssuedAt;

  /// Appeal deadline (after the notice)
  @BuiltValueField(wireName: r'appeal_deadline')
  DateTime get appealDeadline;

  CreateStandingDecisionDto._();

  factory CreateStandingDecisionDto([
    void updates(CreateStandingDecisionDtoBuilder b),
  ]) = _$CreateStandingDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateStandingDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateStandingDecisionDto> get serializer =>
      _$CreateStandingDecisionDtoSerializer();
}

class _$CreateStandingDecisionDtoSerializer
    implements PrimitiveSerializer<CreateStandingDecisionDto> {
  @override
  final Iterable<Type> types = const [
    CreateStandingDecisionDto,
    _$CreateStandingDecisionDto,
  ];

  @override
  final String wireName = r'CreateStandingDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateStandingDecisionDto object, {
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
    yield r'standing_code';
    yield serializers.serialize(
      object.standingCode,
      specifiedType: const FullType(CreateStandingDecisionDtoStandingCodeEnum),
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
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateStandingDecisionDto object, {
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
    required CreateStandingDecisionDtoBuilder result,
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
        case r'standing_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateStandingDecisionDtoStandingCodeEnum,
                    ),
                  )
                  as CreateStandingDecisionDtoStandingCodeEnum;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateStandingDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateStandingDecisionDtoBuilder();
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

class CreateStandingDecisionDtoStandingCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'good_standing')
  static const CreateStandingDecisionDtoStandingCodeEnum goodStanding =
      _$createStandingDecisionDtoStandingCodeEnum_goodStanding;
  @BuiltValueEnumConst(wireName: r'reduced_load')
  static const CreateStandingDecisionDtoStandingCodeEnum reducedLoad =
      _$createStandingDecisionDtoStandingCodeEnum_reducedLoad;
  @BuiltValueEnumConst(wireName: r'probation')
  static const CreateStandingDecisionDtoStandingCodeEnum probation =
      _$createStandingDecisionDtoStandingCodeEnum_probation;
  @BuiltValueEnumConst(wireName: r'support_action')
  static const CreateStandingDecisionDtoStandingCodeEnum supportAction =
      _$createStandingDecisionDtoStandingCodeEnum_supportAction;
  @BuiltValueEnumConst(wireName: r'discontinuation')
  static const CreateStandingDecisionDtoStandingCodeEnum discontinuation =
      _$createStandingDecisionDtoStandingCodeEnum_discontinuation;

  static Serializer<CreateStandingDecisionDtoStandingCodeEnum> get serializer =>
      _$createStandingDecisionDtoStandingCodeEnumSerializer;

  const CreateStandingDecisionDtoStandingCodeEnum._(String name) : super(name);

  static BuiltSet<CreateStandingDecisionDtoStandingCodeEnum> get values =>
      _$createStandingDecisionDtoStandingCodeEnumValues;
  static CreateStandingDecisionDtoStandingCodeEnum valueOf(String name) =>
      _$createStandingDecisionDtoStandingCodeEnumValueOf(name);
}
