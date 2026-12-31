//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_access_policy_values_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_access_policy_publish_dto.g.dart';

/// LmsAccessPolicyPublishDto
///
/// Properties:
/// * [schoolId]
/// * [stage]
/// * [intentId]
/// * [baseVersion]
/// * [requestedBy]
/// * [reason]
/// * [evidenceRef]
/// * [provenanceRef]
/// * [effectiveFrom]
/// * [effectiveUntil]
/// * [family]
/// * [values]
@BuiltValue()
abstract class LmsAccessPolicyPublishDto
    implements
        Built<LmsAccessPolicyPublishDto, LmsAccessPolicyPublishDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'stage')
  LmsAccessPolicyPublishDtoStageEnum? get stage;
  // enum stageEnum {  draft,  };

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'requestedBy')
  String get requestedBy;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'provenanceRef')
  String get provenanceRef;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveUntil')
  DateTime get effectiveUntil;

  @BuiltValueField(wireName: r'family')
  LmsAccessPolicyPublishDtoFamilyEnum get family;
  // enum familyEnum {  lms_guardian_material,  lms_accommodation,  };

  @BuiltValueField(wireName: r'values')
  LmsAccessPolicyValuesDto get values;

  LmsAccessPolicyPublishDto._();

  factory LmsAccessPolicyPublishDto(
          [void updates(LmsAccessPolicyPublishDtoBuilder b)]) =
      _$LmsAccessPolicyPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAccessPolicyPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAccessPolicyPublishDto> get serializer =>
      _$LmsAccessPolicyPublishDtoSerializer();
}

class _$LmsAccessPolicyPublishDtoSerializer
    implements PrimitiveSerializer<LmsAccessPolicyPublishDto> {
  @override
  final Iterable<Type> types = const [
    LmsAccessPolicyPublishDto,
    _$LmsAccessPolicyPublishDto
  ];

  @override
  final String wireName = r'LmsAccessPolicyPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAccessPolicyPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    if (object.stage != null) {
      yield r'stage';
      yield serializers.serialize(
        object.stage,
        specifiedType: const FullType(LmsAccessPolicyPublishDtoStageEnum),
      );
    }
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'requestedBy';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'provenanceRef';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveUntil';
    yield serializers.serialize(
      object.effectiveUntil,
      specifiedType: const FullType(DateTime),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(LmsAccessPolicyPublishDtoFamilyEnum),
    );
    yield r'values';
    yield serializers.serialize(
      object.values,
      specifiedType: const FullType(LmsAccessPolicyValuesDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAccessPolicyPublishDto object, {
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
    required LmsAccessPolicyPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schoolId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'stage':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsAccessPolicyPublishDtoStageEnum),
          ) as LmsAccessPolicyPublishDtoStageEnum;
          result.stage = valueDes;
          break;
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'baseVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'requestedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestedBy = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'provenanceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceRef = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveUntil':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveUntil = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsAccessPolicyPublishDtoFamilyEnum),
          ) as LmsAccessPolicyPublishDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'values':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsAccessPolicyValuesDto),
          ) as LmsAccessPolicyValuesDto;
          result.values.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAccessPolicyPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAccessPolicyPublishDtoBuilder();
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

class LmsAccessPolicyPublishDtoStageEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsAccessPolicyPublishDtoStageEnum draft =
      _$lmsAccessPolicyPublishDtoStageEnum_draft;

  static Serializer<LmsAccessPolicyPublishDtoStageEnum> get serializer =>
      _$lmsAccessPolicyPublishDtoStageEnumSerializer;

  const LmsAccessPolicyPublishDtoStageEnum._(String name) : super(name);

  static BuiltSet<LmsAccessPolicyPublishDtoStageEnum> get values =>
      _$lmsAccessPolicyPublishDtoStageEnumValues;
  static LmsAccessPolicyPublishDtoStageEnum valueOf(String name) =>
      _$lmsAccessPolicyPublishDtoStageEnumValueOf(name);
}

class LmsAccessPolicyPublishDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lms_guardian_material')
  static const LmsAccessPolicyPublishDtoFamilyEnum lmsGuardianMaterial =
      _$lmsAccessPolicyPublishDtoFamilyEnum_lmsGuardianMaterial;
  @BuiltValueEnumConst(wireName: r'lms_accommodation')
  static const LmsAccessPolicyPublishDtoFamilyEnum lmsAccommodation =
      _$lmsAccessPolicyPublishDtoFamilyEnum_lmsAccommodation;

  static Serializer<LmsAccessPolicyPublishDtoFamilyEnum> get serializer =>
      _$lmsAccessPolicyPublishDtoFamilyEnumSerializer;

  const LmsAccessPolicyPublishDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<LmsAccessPolicyPublishDtoFamilyEnum> get values =>
      _$lmsAccessPolicyPublishDtoFamilyEnumValues;
  static LmsAccessPolicyPublishDtoFamilyEnum valueOf(String name) =>
      _$lmsAccessPolicyPublishDtoFamilyEnumValueOf(name);
}
