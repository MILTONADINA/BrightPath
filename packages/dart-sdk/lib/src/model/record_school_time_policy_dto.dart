//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_school_time_policy_dto.g.dart';

/// RecordSchoolTimePolicyDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [organizationId] - School (ADR-006 leaf) the policy governs
/// * [timezone] - IANA timezone of the school, e.g. Africa/Nairobi
/// * [timezoneRuleVersion] - Timezone-rule version in force for this policy
@BuiltValue()
abstract class RecordSchoolTimePolicyDto
    implements
        Built<RecordSchoolTimePolicyDto, RecordSchoolTimePolicyDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School (ADR-006 leaf) the policy governs
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// IANA timezone of the school, e.g. Africa/Nairobi
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  /// Timezone-rule version in force for this policy
  @BuiltValueField(wireName: r'timezone_rule_version')
  String get timezoneRuleVersion;

  RecordSchoolTimePolicyDto._();

  factory RecordSchoolTimePolicyDto([
    void updates(RecordSchoolTimePolicyDtoBuilder b),
  ]) = _$RecordSchoolTimePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordSchoolTimePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordSchoolTimePolicyDto> get serializer =>
      _$RecordSchoolTimePolicyDtoSerializer();
}

class _$RecordSchoolTimePolicyDtoSerializer
    implements PrimitiveSerializer<RecordSchoolTimePolicyDto> {
  @override
  final Iterable<Type> types = const [
    RecordSchoolTimePolicyDto,
    _$RecordSchoolTimePolicyDto,
  ];

  @override
  final String wireName = r'RecordSchoolTimePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordSchoolTimePolicyDto object, {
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
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'timezone_rule_version';
    yield serializers.serialize(
      object.timezoneRuleVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordSchoolTimePolicyDto object, {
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
    required RecordSchoolTimePolicyDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'timezone_rule_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezoneRuleVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordSchoolTimePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordSchoolTimePolicyDtoBuilder();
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
