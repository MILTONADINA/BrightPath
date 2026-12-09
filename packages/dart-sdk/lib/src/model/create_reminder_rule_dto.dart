//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_reminder_rule_dto.g.dart';

/// CreateReminderRuleDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [programmeId] - Programme the rule governs
/// * [dueWork] - Policy-defined due work
/// * [leadDays] - Days before the due date the reminder is sent, set by the programme
@BuiltValue()
abstract class CreateReminderRuleDto
    implements Built<CreateReminderRuleDto, CreateReminderRuleDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Programme the rule governs
  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  /// Policy-defined due work
  @BuiltValueField(wireName: r'due_work')
  CreateReminderRuleDtoDueWorkEnum get dueWork;
  // enum dueWorkEnum {  progress_report,  thesis_draft,  thesis_submission,  examiner_review,  };

  /// Days before the due date the reminder is sent, set by the programme
  @BuiltValueField(wireName: r'lead_days')
  num get leadDays;

  CreateReminderRuleDto._();

  factory CreateReminderRuleDto([
    void updates(CreateReminderRuleDtoBuilder b),
  ]) = _$CreateReminderRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateReminderRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateReminderRuleDto> get serializer =>
      _$CreateReminderRuleDtoSerializer();
}

class _$CreateReminderRuleDtoSerializer
    implements PrimitiveSerializer<CreateReminderRuleDto> {
  @override
  final Iterable<Type> types = const [
    CreateReminderRuleDto,
    _$CreateReminderRuleDto,
  ];

  @override
  final String wireName = r'CreateReminderRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateReminderRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'due_work';
    yield serializers.serialize(
      object.dueWork,
      specifiedType: const FullType(CreateReminderRuleDtoDueWorkEnum),
    );
    yield r'lead_days';
    yield serializers.serialize(
      object.leadDays,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateReminderRuleDto object, {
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
    required CreateReminderRuleDtoBuilder result,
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
        case r'programme_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeId = valueDes;
          break;
        case r'due_work':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateReminderRuleDtoDueWorkEnum,
                    ),
                  )
                  as CreateReminderRuleDtoDueWorkEnum;
          result.dueWork = valueDes;
          break;
        case r'lead_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.leadDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateReminderRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateReminderRuleDtoBuilder();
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

class CreateReminderRuleDtoDueWorkEnum extends EnumClass {
  /// Policy-defined due work
  @BuiltValueEnumConst(wireName: r'progress_report')
  static const CreateReminderRuleDtoDueWorkEnum progressReport =
      _$createReminderRuleDtoDueWorkEnum_progressReport;

  /// Policy-defined due work
  @BuiltValueEnumConst(wireName: r'thesis_draft')
  static const CreateReminderRuleDtoDueWorkEnum thesisDraft =
      _$createReminderRuleDtoDueWorkEnum_thesisDraft;

  /// Policy-defined due work
  @BuiltValueEnumConst(wireName: r'thesis_submission')
  static const CreateReminderRuleDtoDueWorkEnum thesisSubmission =
      _$createReminderRuleDtoDueWorkEnum_thesisSubmission;

  /// Policy-defined due work
  @BuiltValueEnumConst(wireName: r'examiner_review')
  static const CreateReminderRuleDtoDueWorkEnum examinerReview =
      _$createReminderRuleDtoDueWorkEnum_examinerReview;

  static Serializer<CreateReminderRuleDtoDueWorkEnum> get serializer =>
      _$createReminderRuleDtoDueWorkEnumSerializer;

  const CreateReminderRuleDtoDueWorkEnum._(String name) : super(name);

  static BuiltSet<CreateReminderRuleDtoDueWorkEnum> get values =>
      _$createReminderRuleDtoDueWorkEnumValues;
  static CreateReminderRuleDtoDueWorkEnum valueOf(String name) =>
      _$createReminderRuleDtoDueWorkEnumValueOf(name);
}
