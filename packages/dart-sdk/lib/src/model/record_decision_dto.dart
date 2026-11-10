//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/decision_base_versions_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_decision_dto.g.dart';

/// RecordDecisionDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [outcome]
/// * [reasons] - Reasons for the decision (required)
/// * [baseVersions]
@BuiltValue()
abstract class RecordDecisionDto
    implements Built<RecordDecisionDto, RecordDecisionDtoBuilder> {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'outcome')
  RecordDecisionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  ADMIT,  REJECT,  };

  /// Reasons for the decision (required)
  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  @BuiltValueField(wireName: r'base_versions')
  DecisionBaseVersionsDto get baseVersions;

  RecordDecisionDto._();

  factory RecordDecisionDto([void updates(RecordDecisionDtoBuilder b)]) =
      _$RecordDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordDecisionDto> get serializer =>
      _$RecordDecisionDtoSerializer();
}

class _$RecordDecisionDtoSerializer
    implements PrimitiveSerializer<RecordDecisionDto> {
  @override
  final Iterable<Type> types = const [RecordDecisionDto, _$RecordDecisionDto];

  @override
  final String wireName = r'RecordDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordDecisionDto object, {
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
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(RecordDecisionDtoOutcomeEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'base_versions';
    yield serializers.serialize(
      object.baseVersions,
      specifiedType: const FullType(DecisionBaseVersionsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordDecisionDto object, {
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
    required RecordDecisionDtoBuilder result,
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
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RecordDecisionDtoOutcomeEnum),
          ) as RecordDecisionDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reasons':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        case r'base_versions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DecisionBaseVersionsDto),
          ) as DecisionBaseVersionsDto;
          result.baseVersions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordDecisionDtoBuilder();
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

class RecordDecisionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADMIT')
  static const RecordDecisionDtoOutcomeEnum ADMIT =
      _$recordDecisionDtoOutcomeEnum_ADMIT;
  @BuiltValueEnumConst(wireName: r'REJECT')
  static const RecordDecisionDtoOutcomeEnum REJECT =
      _$recordDecisionDtoOutcomeEnum_REJECT;

  static Serializer<RecordDecisionDtoOutcomeEnum> get serializer =>
      _$recordDecisionDtoOutcomeEnumSerializer;

  const RecordDecisionDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<RecordDecisionDtoOutcomeEnum> get values =>
      _$recordDecisionDtoOutcomeEnumValues;
  static RecordDecisionDtoOutcomeEnum valueOf(String name) =>
      _$recordDecisionDtoOutcomeEnumValueOf(name);
}
