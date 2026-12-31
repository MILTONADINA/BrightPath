//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/duty_pair_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_duty_rule_draft_dto.g.dart';

/// SchoolDutyRuleDraftDto
///
/// Properties:
/// * [intentId]
/// * [baseVersion] - Published version drawn from
/// * [reason]
/// * [pairs] - The complete list of this scope; it replaces the last one
/// * [organizationId]
@BuiltValue()
abstract class SchoolDutyRuleDraftDto
    implements Built<SchoolDutyRuleDraftDto, SchoolDutyRuleDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Published version drawn from
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The complete list of this scope; it replaces the last one
  @BuiltValueField(wireName: r'pairs')
  BuiltList<DutyPairDto> get pairs;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  SchoolDutyRuleDraftDto._();

  factory SchoolDutyRuleDraftDto(
          [void updates(SchoolDutyRuleDraftDtoBuilder b)]) =
      _$SchoolDutyRuleDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolDutyRuleDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolDutyRuleDraftDto> get serializer =>
      _$SchoolDutyRuleDraftDtoSerializer();
}

class _$SchoolDutyRuleDraftDtoSerializer
    implements PrimitiveSerializer<SchoolDutyRuleDraftDto> {
  @override
  final Iterable<Type> types = const [
    SchoolDutyRuleDraftDto,
    _$SchoolDutyRuleDraftDto
  ];

  @override
  final String wireName = r'SchoolDutyRuleDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolDutyRuleDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'pairs';
    yield serializers.serialize(
      object.pairs,
      specifiedType: const FullType(BuiltList, [FullType(DutyPairDto)]),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolDutyRuleDraftDto object, {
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
    required SchoolDutyRuleDraftDtoBuilder result,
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
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'pairs':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(DutyPairDto)]),
          ) as BuiltList<DutyPairDto>;
          result.pairs.replace(valueDes);
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolDutyRuleDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolDutyRuleDraftDtoBuilder();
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
