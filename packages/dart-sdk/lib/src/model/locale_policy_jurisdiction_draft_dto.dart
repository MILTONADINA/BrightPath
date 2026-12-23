//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_jurisdiction_draft_dto.g.dart';

/// LocalePolicyJurisdictionDraftDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [countryCode]
/// * [matrixVersion]
/// * [rightsDeadlinePolicyRef]
/// * [retentionPolicyRef]
/// * [supersedesProfileId]
/// * [effectiveFrom]
/// * [reason]
/// * [draftedBy]
/// * [createdAt]
@BuiltValue()
abstract class LocalePolicyJurisdictionDraftDto
    implements
        Built<LocalePolicyJurisdictionDraftDto,
            LocalePolicyJurisdictionDraftDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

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

  @BuiltValueField(wireName: r'supersedes_profile_id')
  String? get supersedesProfileId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LocalePolicyJurisdictionDraftDto._();

  factory LocalePolicyJurisdictionDraftDto(
          [void updates(LocalePolicyJurisdictionDraftDtoBuilder b)]) =
      _$LocalePolicyJurisdictionDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyJurisdictionDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyJurisdictionDraftDto> get serializer =>
      _$LocalePolicyJurisdictionDraftDtoSerializer();
}

class _$LocalePolicyJurisdictionDraftDtoSerializer
    implements PrimitiveSerializer<LocalePolicyJurisdictionDraftDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyJurisdictionDraftDto,
    _$LocalePolicyJurisdictionDraftDto
  ];

  @override
  final String wireName = r'LocalePolicyJurisdictionDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyJurisdictionDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'supersedes_profile_id';
    yield object.supersedesProfileId == null
        ? null
        : serializers.serialize(
            object.supersedesProfileId,
            specifiedType: const FullType.nullable(String),
          );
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
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyJurisdictionDraftDto object, {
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
    required LocalePolicyJurisdictionDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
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
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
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
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyJurisdictionDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyJurisdictionDraftDtoBuilder();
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
