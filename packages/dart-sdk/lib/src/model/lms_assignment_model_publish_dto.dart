//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_model_file_policy_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_model_publish_dto.g.dart';

/// LmsAssignmentModelPublishDto
///
/// Properties:
/// * [maxScore] - Decimal string, never a JSON number.
/// * [scoreUnit]
/// * [scorePrecision]
/// * [dueLocal]
/// * [componentRef]
/// * [componentWeight]
/// * [textMaxChars]
/// * [attemptsAllowed]
/// * [filePolicy]
/// * [accommodationRuleRef] - Opaque id of an lms_accommodation_partitions row (FR-004).
/// * [extensionRuleRef]
/// * [latenessRuleRef] - The school's rule, or the explicit value 'none' (LB-07).
/// * [correctionRuleRef]
/// * [appealRuleRef]
/// * [intentId]
/// * [baseVersion] - The draft assignment_version.
/// * [submissionFormat]
@BuiltValue()
abstract class LmsAssignmentModelPublishDto
    implements
        Built<
          LmsAssignmentModelPublishDto,
          LmsAssignmentModelPublishDtoBuilder
        > {
  /// Decimal string, never a JSON number.
  @BuiltValueField(wireName: r'max_score')
  String? get maxScore;

  @BuiltValueField(wireName: r'score_unit')
  String? get scoreUnit;

  @BuiltValueField(wireName: r'score_precision')
  num? get scorePrecision;

  @BuiltValueField(wireName: r'due_local')
  String? get dueLocal;

  @BuiltValueField(wireName: r'component_ref')
  String? get componentRef;

  @BuiltValueField(wireName: r'component_weight')
  String? get componentWeight;

  @BuiltValueField(wireName: r'text_max_chars')
  num? get textMaxChars;

  @BuiltValueField(wireName: r'attempts_allowed')
  num? get attemptsAllowed;

  @BuiltValueField(wireName: r'file_policy')
  LmsAssignmentModelFilePolicyDto? get filePolicy;

  /// Opaque id of an lms_accommodation_partitions row (FR-004).
  @BuiltValueField(wireName: r'accommodation_rule_ref')
  String? get accommodationRuleRef;

  @BuiltValueField(wireName: r'extension_rule_ref')
  String? get extensionRuleRef;

  /// The school's rule, or the explicit value 'none' (LB-07).
  @BuiltValueField(wireName: r'lateness_rule_ref')
  String? get latenessRuleRef;

  @BuiltValueField(wireName: r'correction_rule_ref')
  String? get correctionRuleRef;

  @BuiltValueField(wireName: r'appeal_rule_ref')
  String? get appealRuleRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The draft assignment_version.
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'submission_format')
  LmsAssignmentModelPublishDtoSubmissionFormatEnum? get submissionFormat;
  // enum submissionFormatEnum {  text_entry,  external_link,  file_upload,  online_quiz,  };

  LmsAssignmentModelPublishDto._();

  factory LmsAssignmentModelPublishDto([
    void updates(LmsAssignmentModelPublishDtoBuilder b),
  ]) = _$LmsAssignmentModelPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentModelPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentModelPublishDto> get serializer =>
      _$LmsAssignmentModelPublishDtoSerializer();
}

class _$LmsAssignmentModelPublishDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentModelPublishDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentModelPublishDto,
    _$LmsAssignmentModelPublishDto,
  ];

  @override
  final String wireName = r'LmsAssignmentModelPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentModelPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.maxScore != null) {
      yield r'max_score';
      yield serializers.serialize(
        object.maxScore,
        specifiedType: const FullType(String),
      );
    }
    if (object.scoreUnit != null) {
      yield r'score_unit';
      yield serializers.serialize(
        object.scoreUnit,
        specifiedType: const FullType(String),
      );
    }
    if (object.scorePrecision != null) {
      yield r'score_precision';
      yield serializers.serialize(
        object.scorePrecision,
        specifiedType: const FullType(num),
      );
    }
    if (object.dueLocal != null) {
      yield r'due_local';
      yield serializers.serialize(
        object.dueLocal,
        specifiedType: const FullType(String),
      );
    }
    if (object.componentRef != null) {
      yield r'component_ref';
      yield serializers.serialize(
        object.componentRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.componentWeight != null) {
      yield r'component_weight';
      yield serializers.serialize(
        object.componentWeight,
        specifiedType: const FullType(String),
      );
    }
    if (object.textMaxChars != null) {
      yield r'text_max_chars';
      yield serializers.serialize(
        object.textMaxChars,
        specifiedType: const FullType(num),
      );
    }
    if (object.attemptsAllowed != null) {
      yield r'attempts_allowed';
      yield serializers.serialize(
        object.attemptsAllowed,
        specifiedType: const FullType(num),
      );
    }
    if (object.filePolicy != null) {
      yield r'file_policy';
      yield serializers.serialize(
        object.filePolicy,
        specifiedType: const FullType(LmsAssignmentModelFilePolicyDto),
      );
    }
    if (object.accommodationRuleRef != null) {
      yield r'accommodation_rule_ref';
      yield serializers.serialize(
        object.accommodationRuleRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.extensionRuleRef != null) {
      yield r'extension_rule_ref';
      yield serializers.serialize(
        object.extensionRuleRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.latenessRuleRef != null) {
      yield r'lateness_rule_ref';
      yield serializers.serialize(
        object.latenessRuleRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.correctionRuleRef != null) {
      yield r'correction_rule_ref';
      yield serializers.serialize(
        object.correctionRuleRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.appealRuleRef != null) {
      yield r'appeal_rule_ref';
      yield serializers.serialize(
        object.appealRuleRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    if (object.submissionFormat != null) {
      yield r'submission_format';
      yield serializers.serialize(
        object.submissionFormat,
        specifiedType: const FullType(
          LmsAssignmentModelPublishDtoSubmissionFormatEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentModelPublishDto object, {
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
    required LmsAssignmentModelPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'component_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentRef = valueDes;
          break;
        case r'component_weight':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentWeight = valueDes;
          break;
        case r'text_max_chars':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
                    specifiedType: const FullType(
                      LmsAssignmentModelFilePolicyDto,
                    ),
                  )
                  as LmsAssignmentModelFilePolicyDto;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'submission_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentModelPublishDtoSubmissionFormatEnum,
                    ),
                  )
                  as LmsAssignmentModelPublishDtoSubmissionFormatEnum;
          result.submissionFormat = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentModelPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentModelPublishDtoBuilder();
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

class LmsAssignmentModelPublishDtoSubmissionFormatEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'text_entry')
  static const LmsAssignmentModelPublishDtoSubmissionFormatEnum textEntry =
      _$lmsAssignmentModelPublishDtoSubmissionFormatEnum_textEntry;
  @BuiltValueEnumConst(wireName: r'external_link')
  static const LmsAssignmentModelPublishDtoSubmissionFormatEnum externalLink =
      _$lmsAssignmentModelPublishDtoSubmissionFormatEnum_externalLink;
  @BuiltValueEnumConst(wireName: r'file_upload')
  static const LmsAssignmentModelPublishDtoSubmissionFormatEnum fileUpload =
      _$lmsAssignmentModelPublishDtoSubmissionFormatEnum_fileUpload;
  @BuiltValueEnumConst(wireName: r'online_quiz')
  static const LmsAssignmentModelPublishDtoSubmissionFormatEnum onlineQuiz =
      _$lmsAssignmentModelPublishDtoSubmissionFormatEnum_onlineQuiz;

  static Serializer<LmsAssignmentModelPublishDtoSubmissionFormatEnum>
  get serializer =>
      _$lmsAssignmentModelPublishDtoSubmissionFormatEnumSerializer;

  const LmsAssignmentModelPublishDtoSubmissionFormatEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentModelPublishDtoSubmissionFormatEnum>
  get values => _$lmsAssignmentModelPublishDtoSubmissionFormatEnumValues;
  static LmsAssignmentModelPublishDtoSubmissionFormatEnum valueOf(
    String name,
  ) => _$lmsAssignmentModelPublishDtoSubmissionFormatEnumValueOf(name);
}
