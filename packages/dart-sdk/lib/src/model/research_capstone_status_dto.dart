//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/research_capstone_activity_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_capstone_status_dto.g.dart';

/// ResearchCapstoneStatusDto
///
/// Properties:
/// * [projectId]
/// * [ruleVersion] - Version of the capstone rule in force; null when none is current
/// * [steps] - State of each step: done, open or pending a predecessor
/// * [activity]
/// * [awardContributes] - True only when the published rule includes the assessment and an approved result exists
@BuiltValue()
abstract class ResearchCapstoneStatusDto
    implements
        Built<ResearchCapstoneStatusDto, ResearchCapstoneStatusDtoBuilder> {
  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  /// Version of the capstone rule in force; null when none is current
  @BuiltValueField(wireName: r'rule_version')
  String? get ruleVersion;

  /// State of each step: done, open or pending a predecessor
  @BuiltValueField(wireName: r'steps')
  BuiltMap<String, ResearchCapstoneStatusDtoStepsEnum> get steps;
  // enum stepsEnum {  done,  open,  pending,  };

  @BuiltValueField(wireName: r'activity')
  ResearchCapstoneActivityDto get activity;

  /// True only when the published rule includes the assessment and an approved result exists
  @BuiltValueField(wireName: r'award_contributes')
  bool get awardContributes;

  ResearchCapstoneStatusDto._();

  factory ResearchCapstoneStatusDto([
    void updates(ResearchCapstoneStatusDtoBuilder b),
  ]) = _$ResearchCapstoneStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchCapstoneStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchCapstoneStatusDto> get serializer =>
      _$ResearchCapstoneStatusDtoSerializer();
}

class _$ResearchCapstoneStatusDtoSerializer
    implements PrimitiveSerializer<ResearchCapstoneStatusDto> {
  @override
  final Iterable<Type> types = const [
    ResearchCapstoneStatusDto,
    _$ResearchCapstoneStatusDto,
  ];

  @override
  final String wireName = r'ResearchCapstoneStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchCapstoneStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version';
    yield object.ruleVersion == null
        ? null
        : serializers.serialize(
            object.ruleVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'steps';
    yield serializers.serialize(
      object.steps,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(ResearchCapstoneStatusDtoStepsEnum),
      ]),
    );
    yield r'activity';
    yield serializers.serialize(
      object.activity,
      specifiedType: const FullType(ResearchCapstoneActivityDto),
    );
    yield r'award_contributes';
    yield serializers.serialize(
      object.awardContributes,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchCapstoneStatusDto object, {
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
    required ResearchCapstoneStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'project_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectId = valueDes;
          break;
        case r'rule_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ruleVersion = valueDes;
          break;
        case r'steps':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(ResearchCapstoneStatusDtoStepsEnum),
                    ]),
                  )
                  as BuiltMap<String, ResearchCapstoneStatusDtoStepsEnum>;
          result.steps.replace(valueDes);
          break;
        case r'activity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ResearchCapstoneActivityDto),
                  )
                  as ResearchCapstoneActivityDto;
          result.activity.replace(valueDes);
          break;
        case r'award_contributes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.awardContributes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchCapstoneStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchCapstoneStatusDtoBuilder();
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

class ResearchCapstoneStatusDtoStepsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'done')
  static const ResearchCapstoneStatusDtoStepsEnum done =
      _$researchCapstoneStatusDtoStepsEnum_done;
  @BuiltValueEnumConst(wireName: r'open')
  static const ResearchCapstoneStatusDtoStepsEnum open =
      _$researchCapstoneStatusDtoStepsEnum_open;
  @BuiltValueEnumConst(wireName: r'pending')
  static const ResearchCapstoneStatusDtoStepsEnum pending =
      _$researchCapstoneStatusDtoStepsEnum_pending;

  static Serializer<ResearchCapstoneStatusDtoStepsEnum> get serializer =>
      _$researchCapstoneStatusDtoStepsEnumSerializer;

  const ResearchCapstoneStatusDtoStepsEnum._(String name) : super(name);

  static BuiltSet<ResearchCapstoneStatusDtoStepsEnum> get values =>
      _$researchCapstoneStatusDtoStepsEnumValues;
  static ResearchCapstoneStatusDtoStepsEnum valueOf(String name) =>
      _$researchCapstoneStatusDtoStepsEnumValueOf(name);
}
