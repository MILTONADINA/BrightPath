//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_accommodation_target_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_accommodation_decision_dto.g.dart';

/// LmsAccommodationDecisionDto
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
/// * [state]
/// * [target]
@BuiltValue()
abstract class LmsAccommodationDecisionDto
    implements
        Built<LmsAccommodationDecisionDto, LmsAccommodationDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'stage')
  LmsAccommodationDecisionDtoStageEnum? get stage;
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

  @BuiltValueField(wireName: r'state')
  LmsAccommodationDecisionDtoStateEnum get state;
  // enum stateEnum {  approved,  revoked,  };

  @BuiltValueField(wireName: r'target')
  LmsAccommodationTargetDto get target;

  LmsAccommodationDecisionDto._();

  factory LmsAccommodationDecisionDto(
          [void updates(LmsAccommodationDecisionDtoBuilder b)]) =
      _$LmsAccommodationDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAccommodationDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAccommodationDecisionDto> get serializer =>
      _$LmsAccommodationDecisionDtoSerializer();
}

class _$LmsAccommodationDecisionDtoSerializer
    implements PrimitiveSerializer<LmsAccommodationDecisionDto> {
  @override
  final Iterable<Type> types = const [
    LmsAccommodationDecisionDto,
    _$LmsAccommodationDecisionDto
  ];

  @override
  final String wireName = r'LmsAccommodationDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAccommodationDecisionDto object, {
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
        specifiedType: const FullType(LmsAccommodationDecisionDtoStageEnum),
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
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsAccommodationDecisionDtoStateEnum),
    );
    yield r'target';
    yield serializers.serialize(
      object.target,
      specifiedType: const FullType(LmsAccommodationTargetDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAccommodationDecisionDto object, {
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
    required LmsAccommodationDecisionDtoBuilder result,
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
            specifiedType: const FullType(LmsAccommodationDecisionDtoStageEnum),
          ) as LmsAccommodationDecisionDtoStageEnum;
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
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsAccommodationDecisionDtoStateEnum),
          ) as LmsAccommodationDecisionDtoStateEnum;
          result.state = valueDes;
          break;
        case r'target':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsAccommodationTargetDto),
          ) as LmsAccommodationTargetDto;
          result.target.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAccommodationDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAccommodationDecisionDtoBuilder();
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

class LmsAccommodationDecisionDtoStageEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsAccommodationDecisionDtoStageEnum draft =
      _$lmsAccommodationDecisionDtoStageEnum_draft;

  static Serializer<LmsAccommodationDecisionDtoStageEnum> get serializer =>
      _$lmsAccommodationDecisionDtoStageEnumSerializer;

  const LmsAccommodationDecisionDtoStageEnum._(String name) : super(name);

  static BuiltSet<LmsAccommodationDecisionDtoStageEnum> get values =>
      _$lmsAccommodationDecisionDtoStageEnumValues;
  static LmsAccommodationDecisionDtoStageEnum valueOf(String name) =>
      _$lmsAccommodationDecisionDtoStageEnumValueOf(name);
}

class LmsAccommodationDecisionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const LmsAccommodationDecisionDtoStateEnum approved =
      _$lmsAccommodationDecisionDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const LmsAccommodationDecisionDtoStateEnum revoked =
      _$lmsAccommodationDecisionDtoStateEnum_revoked;

  static Serializer<LmsAccommodationDecisionDtoStateEnum> get serializer =>
      _$lmsAccommodationDecisionDtoStateEnumSerializer;

  const LmsAccommodationDecisionDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsAccommodationDecisionDtoStateEnum> get values =>
      _$lmsAccommodationDecisionDtoStateEnumValues;
  static LmsAccommodationDecisionDtoStateEnum valueOf(String name) =>
      _$lmsAccommodationDecisionDtoStateEnumValueOf(name);
}
