//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_draft_jurisdiction_dto.g.dart';

/// LocalePolicyDraftJurisdictionDto
///
/// Properties:
/// * [intentId]
/// * [tenantId] - The tenant this profile is about
/// * [countryCode]
/// * [matrixVersion]
/// * [rightsDeadlinePolicyRef]
/// * [retentionPolicyRef]
/// * [supersedesProfileId] - The profile of this tenant that the draft replaces
/// * [effectiveFrom]
/// * [reason]
@BuiltValue()
abstract class LocalePolicyDraftJurisdictionDto
    implements
        Built<LocalePolicyDraftJurisdictionDto,
            LocalePolicyDraftJurisdictionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The tenant this profile is about
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'matrix_version')
  String get matrixVersion;

  @BuiltValueField(wireName: r'rights_deadline_policy_ref')
  String get rightsDeadlinePolicyRef;

  @BuiltValueField(wireName: r'retention_policy_ref')
  String get retentionPolicyRef;

  /// The profile of this tenant that the draft replaces
  @BuiltValueField(wireName: r'supersedes_profile_id')
  String? get supersedesProfileId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LocalePolicyDraftJurisdictionDto._();

  factory LocalePolicyDraftJurisdictionDto(
          [void updates(LocalePolicyDraftJurisdictionDtoBuilder b)]) =
      _$LocalePolicyDraftJurisdictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyDraftJurisdictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyDraftJurisdictionDto> get serializer =>
      _$LocalePolicyDraftJurisdictionDtoSerializer();
}

class _$LocalePolicyDraftJurisdictionDtoSerializer
    implements PrimitiveSerializer<LocalePolicyDraftJurisdictionDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyDraftJurisdictionDto,
    _$LocalePolicyDraftJurisdictionDto
  ];

  @override
  final String wireName = r'LocalePolicyDraftJurisdictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyDraftJurisdictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'matrix_version';
    yield serializers.serialize(
      object.matrixVersion,
      specifiedType: const FullType(String),
    );
    yield r'rights_deadline_policy_ref';
    yield serializers.serialize(
      object.rightsDeadlinePolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'retention_policy_ref';
    yield serializers.serialize(
      object.retentionPolicyRef,
      specifiedType: const FullType(String),
    );
    if (object.supersedesProfileId != null) {
      yield r'supersedes_profile_id';
      yield serializers.serialize(
        object.supersedesProfileId,
        specifiedType: const FullType(String),
      );
    }
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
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
    LocalePolicyDraftJurisdictionDto object, {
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
    required LocalePolicyDraftJurisdictionDtoBuilder result,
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
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'country_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.countryCode = valueDes;
          break;
        case r'matrix_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.matrixVersion = valueDes;
          break;
        case r'rights_deadline_policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rightsDeadlinePolicyRef = valueDes;
          break;
        case r'retention_policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.retentionPolicyRef = valueDes;
          break;
        case r'supersedes_profile_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesProfileId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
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
  LocalePolicyDraftJurisdictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyDraftJurisdictionDtoBuilder();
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
