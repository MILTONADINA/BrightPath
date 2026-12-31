//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_override_dto.g.dart';

/// LmsUnlockingOverrideDto
///
/// Properties:
/// * [intentId] - Durable intent id; a repeat returns the recorded result.
/// * [organizationId]
/// * [kind]
/// * [moduleId]
/// * [learnerId] - Learner profile (completion overrides only).
/// * [correctedVersion] - The corrected graph or completion-evidence version.
/// * [seenEvidenceVersion] - Required for completion overrides: the latest completion-evidence version the author saw. A newer one on file refuses the override.
/// * [reason]
@BuiltValue()
abstract class LmsUnlockingOverrideDto
    implements Built<LmsUnlockingOverrideDto, LmsUnlockingOverrideDtoBuilder> {
  /// Durable intent id; a repeat returns the recorded result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'kind')
  LmsUnlockingOverrideDtoKindEnum get kind;
  // enum kindEnum {  prerequisite,  completion,  };

  @BuiltValueField(wireName: r'module_id')
  String get moduleId;

  /// Learner profile (completion overrides only).
  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  /// The corrected graph or completion-evidence version.
  @BuiltValueField(wireName: r'corrected_version')
  num get correctedVersion;

  /// Required for completion overrides: the latest completion-evidence version the author saw. A newer one on file refuses the override.
  @BuiltValueField(wireName: r'seen_evidence_version')
  num? get seenEvidenceVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LmsUnlockingOverrideDto._();

  factory LmsUnlockingOverrideDto(
          [void updates(LmsUnlockingOverrideDtoBuilder b)]) =
      _$LmsUnlockingOverrideDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingOverrideDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingOverrideDto> get serializer =>
      _$LmsUnlockingOverrideDtoSerializer();
}

class _$LmsUnlockingOverrideDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingOverrideDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingOverrideDto,
    _$LmsUnlockingOverrideDto
  ];

  @override
  final String wireName = r'LmsUnlockingOverrideDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingOverrideDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LmsUnlockingOverrideDtoKindEnum),
    );
    yield r'module_id';
    yield serializers.serialize(
      object.moduleId,
      specifiedType: const FullType(String),
    );
    if (object.learnerId != null) {
      yield r'learner_id';
      yield serializers.serialize(
        object.learnerId,
        specifiedType: const FullType(String),
      );
    }
    yield r'corrected_version';
    yield serializers.serialize(
      object.correctedVersion,
      specifiedType: const FullType(num),
    );
    if (object.seenEvidenceVersion != null) {
      yield r'seen_evidence_version';
      yield serializers.serialize(
        object.seenEvidenceVersion,
        specifiedType: const FullType(num),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingOverrideDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LmsUnlockingOverrideDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsUnlockingOverrideDtoKindEnum),
          ) as LmsUnlockingOverrideDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'module_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.moduleId = valueDes;
          break;
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'corrected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.correctedVersion = valueDes;
          break;
        case r'seen_evidence_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.seenEvidenceVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  LmsUnlockingOverrideDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingOverrideDtoBuilder();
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

class LmsUnlockingOverrideDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'prerequisite')
  static const LmsUnlockingOverrideDtoKindEnum prerequisite =
      _$lmsUnlockingOverrideDtoKindEnum_prerequisite;
  @BuiltValueEnumConst(wireName: r'completion')
  static const LmsUnlockingOverrideDtoKindEnum completion =
      _$lmsUnlockingOverrideDtoKindEnum_completion;

  static Serializer<LmsUnlockingOverrideDtoKindEnum> get serializer =>
      _$lmsUnlockingOverrideDtoKindEnumSerializer;

  const LmsUnlockingOverrideDtoKindEnum._(String name) : super(name);

  static BuiltSet<LmsUnlockingOverrideDtoKindEnum> get values =>
      _$lmsUnlockingOverrideDtoKindEnumValues;
  static LmsUnlockingOverrideDtoKindEnum valueOf(String name) =>
      _$lmsUnlockingOverrideDtoKindEnumValueOf(name);
}
