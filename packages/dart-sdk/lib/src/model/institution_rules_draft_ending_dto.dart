//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_draft_ending_dto.g.dart';

/// InstitutionRulesDraftEndingDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [draftDigest] - draft_digest of the draft that was read.
/// * [outcome]
/// * [reason]
@BuiltValue()
abstract class InstitutionRulesDraftEndingDto
    implements
        Built<InstitutionRulesDraftEndingDto,
            InstitutionRulesDraftEndingDtoBuilder> {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// draft_digest of the draft that was read.
  @BuiltValueField(wireName: r'draft_digest')
  String get draftDigest;

  @BuiltValueField(wireName: r'outcome')
  InstitutionRulesDraftEndingDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  rejected,  withdrawn,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  InstitutionRulesDraftEndingDto._();

  factory InstitutionRulesDraftEndingDto(
          [void updates(InstitutionRulesDraftEndingDtoBuilder b)]) =
      _$InstitutionRulesDraftEndingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesDraftEndingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesDraftEndingDto> get serializer =>
      _$InstitutionRulesDraftEndingDtoSerializer();
}

class _$InstitutionRulesDraftEndingDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesDraftEndingDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesDraftEndingDto,
    _$InstitutionRulesDraftEndingDto
  ];

  @override
  final String wireName = r'InstitutionRulesDraftEndingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesDraftEndingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'draft_digest';
    yield serializers.serialize(
      object.draftDigest,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(InstitutionRulesDraftEndingDtoOutcomeEnum),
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
    InstitutionRulesDraftEndingDto object, {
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
    required InstitutionRulesDraftEndingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'draft_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftDigest = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(InstitutionRulesDraftEndingDtoOutcomeEnum),
          ) as InstitutionRulesDraftEndingDtoOutcomeEnum;
          result.outcome = valueDes;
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
  InstitutionRulesDraftEndingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesDraftEndingDtoBuilder();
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

class InstitutionRulesDraftEndingDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'rejected')
  static const InstitutionRulesDraftEndingDtoOutcomeEnum rejected =
      _$institutionRulesDraftEndingDtoOutcomeEnum_rejected;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const InstitutionRulesDraftEndingDtoOutcomeEnum withdrawn =
      _$institutionRulesDraftEndingDtoOutcomeEnum_withdrawn;

  static Serializer<InstitutionRulesDraftEndingDtoOutcomeEnum> get serializer =>
      _$institutionRulesDraftEndingDtoOutcomeEnumSerializer;

  const InstitutionRulesDraftEndingDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<InstitutionRulesDraftEndingDtoOutcomeEnum> get values =>
      _$institutionRulesDraftEndingDtoOutcomeEnumValues;
  static InstitutionRulesDraftEndingDtoOutcomeEnum valueOf(String name) =>
      _$institutionRulesDraftEndingDtoOutcomeEnumValueOf(name);
}
