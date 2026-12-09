//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_policy_version_view_dto.g.dart';

/// LmsAssignmentPolicyVersionViewDto
///
/// Properties:
/// * [id]
/// * [assignmentId]
/// * [version]
/// * [kind]
/// * [supersedesVersion]
/// * [reason]
/// * [maxScore] - Exact decimal string
/// * [scoreUnit]
/// * [scorePrecision]
/// * [dueLocal]
/// * [dueInstant]
/// * [tzName]
/// * [tzCalendarVersion]
/// * [componentRef]
/// * [componentWeight] - Exact decimal string
/// * [submissionFormat]
/// * [textMaxChars]
/// * [attemptsAllowed]
/// * [filePolicy] - File policy JSON
/// * [accommodationRuleRef]
/// * [extensionRuleRef]
/// * [latenessRuleRef]
/// * [correctionRuleRef]
/// * [appealRuleRef]
/// * [createdAt]
@BuiltValue()
abstract class LmsAssignmentPolicyVersionViewDto
    implements
        Built<
          LmsAssignmentPolicyVersionViewDto,
          LmsAssignmentPolicyVersionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'assignment_id')
  String get assignmentId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'kind')
  LmsAssignmentPolicyVersionViewDtoKindEnum get kind;
  // enum kindEnum {  publish,  extension,  correction,  };

  @BuiltValueField(wireName: r'supersedes_version')
  num? get supersedesVersion;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Exact decimal string
  @BuiltValueField(wireName: r'max_score')
  String get maxScore;

  @BuiltValueField(wireName: r'score_unit')
  String get scoreUnit;

  @BuiltValueField(wireName: r'score_precision')
  num get scorePrecision;

  @BuiltValueField(wireName: r'due_local')
  String get dueLocal;

  @BuiltValueField(wireName: r'due_instant')
  DateTime get dueInstant;

  @BuiltValueField(wireName: r'tz_name')
  String get tzName;

  @BuiltValueField(wireName: r'tz_calendar_version')
  String get tzCalendarVersion;

  @BuiltValueField(wireName: r'component_ref')
  String? get componentRef;

  /// Exact decimal string
  @BuiltValueField(wireName: r'component_weight')
  String? get componentWeight;

  @BuiltValueField(wireName: r'submission_format')
  LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum get submissionFormat;
  // enum submissionFormatEnum {  text_entry,  external_link,  file_upload,  online_quiz,  };

  @BuiltValueField(wireName: r'text_max_chars')
  num? get textMaxChars;

  @BuiltValueField(wireName: r'attempts_allowed')
  num get attemptsAllowed;

  /// File policy JSON
  @BuiltValueField(wireName: r'file_policy')
  BuiltMap<String, JsonObject?>? get filePolicy;

  @BuiltValueField(wireName: r'accommodation_rule_ref')
  String get accommodationRuleRef;

  @BuiltValueField(wireName: r'extension_rule_ref')
  String get extensionRuleRef;

  @BuiltValueField(wireName: r'lateness_rule_ref')
  String get latenessRuleRef;

  @BuiltValueField(wireName: r'correction_rule_ref')
  String get correctionRuleRef;

  @BuiltValueField(wireName: r'appeal_rule_ref')
  String get appealRuleRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsAssignmentPolicyVersionViewDto._();

  factory LmsAssignmentPolicyVersionViewDto([
    void updates(LmsAssignmentPolicyVersionViewDtoBuilder b),
  ]) = _$LmsAssignmentPolicyVersionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentPolicyVersionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentPolicyVersionViewDto> get serializer =>
      _$LmsAssignmentPolicyVersionViewDtoSerializer();
}

class _$LmsAssignmentPolicyVersionViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentPolicyVersionViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentPolicyVersionViewDto,
    _$LmsAssignmentPolicyVersionViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentPolicyVersionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentPolicyVersionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'assignment_id';
    yield serializers.serialize(
      object.assignmentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LmsAssignmentPolicyVersionViewDtoKindEnum),
    );
    yield r'supersedes_version';
    yield object.supersedesVersion == null
        ? null
        : serializers.serialize(
            object.supersedesVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'max_score';
    yield serializers.serialize(
      object.maxScore,
      specifiedType: const FullType(String),
    );
    yield r'score_unit';
    yield serializers.serialize(
      object.scoreUnit,
      specifiedType: const FullType(String),
    );
    yield r'score_precision';
    yield serializers.serialize(
      object.scorePrecision,
      specifiedType: const FullType(num),
    );
    yield r'due_local';
    yield serializers.serialize(
      object.dueLocal,
      specifiedType: const FullType(String),
    );
    yield r'due_instant';
    yield serializers.serialize(
      object.dueInstant,
      specifiedType: const FullType(DateTime),
    );
    yield r'tz_name';
    yield serializers.serialize(
      object.tzName,
      specifiedType: const FullType(String),
    );
    yield r'tz_calendar_version';
    yield serializers.serialize(
      object.tzCalendarVersion,
      specifiedType: const FullType(String),
    );
    yield r'component_ref';
    yield object.componentRef == null
        ? null
        : serializers.serialize(
            object.componentRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'component_weight';
    yield object.componentWeight == null
        ? null
        : serializers.serialize(
            object.componentWeight,
            specifiedType: const FullType.nullable(String),
          );
    yield r'submission_format';
    yield serializers.serialize(
      object.submissionFormat,
      specifiedType: const FullType(
        LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum,
      ),
    );
    yield r'text_max_chars';
    yield object.textMaxChars == null
        ? null
        : serializers.serialize(
            object.textMaxChars,
            specifiedType: const FullType.nullable(num),
          );
    yield r'attempts_allowed';
    yield serializers.serialize(
      object.attemptsAllowed,
      specifiedType: const FullType(num),
    );
    yield r'file_policy';
    yield object.filePolicy == null
        ? null
        : serializers.serialize(
            object.filePolicy,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
    yield r'accommodation_rule_ref';
    yield serializers.serialize(
      object.accommodationRuleRef,
      specifiedType: const FullType(String),
    );
    yield r'extension_rule_ref';
    yield serializers.serialize(
      object.extensionRuleRef,
      specifiedType: const FullType(String),
    );
    yield r'lateness_rule_ref';
    yield serializers.serialize(
      object.latenessRuleRef,
      specifiedType: const FullType(String),
    );
    yield r'correction_rule_ref';
    yield serializers.serialize(
      object.correctionRuleRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_rule_ref';
    yield serializers.serialize(
      object.appealRuleRef,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentPolicyVersionViewDto object, {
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
    required LmsAssignmentPolicyVersionViewDtoBuilder result,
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
        case r'assignment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentPolicyVersionViewDtoKindEnum,
                    ),
                  )
                  as LmsAssignmentPolicyVersionViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'supersedes_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.supersedesVersion = valueDes;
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
        case r'max_score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maxScore = valueDes;
          break;
        case r'score_unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scoreUnit = valueDes;
          break;
        case r'score_precision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.scorePrecision = valueDes;
          break;
        case r'due_local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueLocal = valueDes;
          break;
        case r'due_instant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.dueInstant = valueDes;
          break;
        case r'tz_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tzName = valueDes;
          break;
        case r'tz_calendar_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tzCalendarVersion = valueDes;
          break;
        case r'component_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.componentRef = valueDes;
          break;
        case r'component_weight':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.componentWeight = valueDes;
          break;
        case r'submission_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum,
                    ),
                  )
                  as LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum;
          result.submissionFormat = valueDes;
          break;
        case r'text_max_chars':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.textMaxChars = valueDes;
          break;
        case r'attempts_allowed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attemptsAllowed = valueDes;
          break;
        case r'file_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.filePolicy.replace(valueDes);
          break;
        case r'accommodation_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accommodationRuleRef = valueDes;
          break;
        case r'extension_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.extensionRuleRef = valueDes;
          break;
        case r'lateness_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.latenessRuleRef = valueDes;
          break;
        case r'correction_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionRuleRef = valueDes;
          break;
        case r'appeal_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealRuleRef = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentPolicyVersionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentPolicyVersionViewDtoBuilder();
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

class LmsAssignmentPolicyVersionViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'publish')
  static const LmsAssignmentPolicyVersionViewDtoKindEnum publish =
      _$lmsAssignmentPolicyVersionViewDtoKindEnum_publish;
  @BuiltValueEnumConst(wireName: r'extension')
  static const LmsAssignmentPolicyVersionViewDtoKindEnum extension_ =
      _$lmsAssignmentPolicyVersionViewDtoKindEnum_extension_;
  @BuiltValueEnumConst(wireName: r'correction')
  static const LmsAssignmentPolicyVersionViewDtoKindEnum correction =
      _$lmsAssignmentPolicyVersionViewDtoKindEnum_correction;

  static Serializer<LmsAssignmentPolicyVersionViewDtoKindEnum> get serializer =>
      _$lmsAssignmentPolicyVersionViewDtoKindEnumSerializer;

  const LmsAssignmentPolicyVersionViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<LmsAssignmentPolicyVersionViewDtoKindEnum> get values =>
      _$lmsAssignmentPolicyVersionViewDtoKindEnumValues;
  static LmsAssignmentPolicyVersionViewDtoKindEnum valueOf(String name) =>
      _$lmsAssignmentPolicyVersionViewDtoKindEnumValueOf(name);
}

class LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'text_entry')
  static const LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum textEntry =
      _$lmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum_textEntry;
  @BuiltValueEnumConst(wireName: r'external_link')
  static const LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum
  externalLink =
      _$lmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum_externalLink;
  @BuiltValueEnumConst(wireName: r'file_upload')
  static const LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum
  fileUpload =
      _$lmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum_fileUpload;
  @BuiltValueEnumConst(wireName: r'online_quiz')
  static const LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum
  onlineQuiz =
      _$lmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum_onlineQuiz;

  static Serializer<LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum>
  get serializer =>
      _$lmsAssignmentPolicyVersionViewDtoSubmissionFormatEnumSerializer;

  const LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum>
  get values => _$lmsAssignmentPolicyVersionViewDtoSubmissionFormatEnumValues;
  static LmsAssignmentPolicyVersionViewDtoSubmissionFormatEnum valueOf(
    String name,
  ) => _$lmsAssignmentPolicyVersionViewDtoSubmissionFormatEnumValueOf(name);
}
