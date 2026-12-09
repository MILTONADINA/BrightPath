//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_model_file_policy_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_model_extension_dto.g.dart';

/// LmsAssignmentModelExtensionDto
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
/// * [baseVersion]
/// * [kind]
/// * [reason]
@BuiltValue()
abstract class LmsAssignmentModelExtensionDto
    implements
        Built<
          LmsAssignmentModelExtensionDto,
          LmsAssignmentModelExtensionDtoBuilder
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

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'kind')
  LmsAssignmentModelExtensionDtoKindEnum get kind;
  // enum kindEnum {  extension,  correction,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LmsAssignmentModelExtensionDto._();

  factory LmsAssignmentModelExtensionDto([
    void updates(LmsAssignmentModelExtensionDtoBuilder b),
  ]) = _$LmsAssignmentModelExtensionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentModelExtensionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentModelExtensionDto> get serializer =>
      _$LmsAssignmentModelExtensionDtoSerializer();
}

class _$LmsAssignmentModelExtensionDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentModelExtensionDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentModelExtensionDto,
    _$LmsAssignmentModelExtensionDto,
  ];

  @override
  final String wireName = r'LmsAssignmentModelExtensionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentModelExtensionDto object, {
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
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LmsAssignmentModelExtensionDtoKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentModelExtensionDto object, {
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
    required LmsAssignmentModelExtensionDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentModelExtensionDtoKindEnum,
                    ),
                  )
                  as LmsAssignmentModelExtensionDtoKindEnum;
          result.kind = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentModelExtensionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentModelExtensionDtoBuilder();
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

class LmsAssignmentModelExtensionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'extension')
  static const LmsAssignmentModelExtensionDtoKindEnum extension_ =
      _$lmsAssignmentModelExtensionDtoKindEnum_extension_;
  @BuiltValueEnumConst(wireName: r'correction')
  static const LmsAssignmentModelExtensionDtoKindEnum correction =
      _$lmsAssignmentModelExtensionDtoKindEnum_correction;

  static Serializer<LmsAssignmentModelExtensionDtoKindEnum> get serializer =>
      _$lmsAssignmentModelExtensionDtoKindEnumSerializer;

  const LmsAssignmentModelExtensionDtoKindEnum._(String name) : super(name);

  static BuiltSet<LmsAssignmentModelExtensionDtoKindEnum> get values =>
      _$lmsAssignmentModelExtensionDtoKindEnumValues;
  static LmsAssignmentModelExtensionDtoKindEnum valueOf(String name) =>
      _$lmsAssignmentModelExtensionDtoKindEnumValueOf(name);
}
