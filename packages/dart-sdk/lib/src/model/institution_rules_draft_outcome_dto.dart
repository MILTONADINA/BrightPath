//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_draft_outcome_dto.g.dart';

/// InstitutionRulesDraftOutcomeDto
///
/// Properties:
/// * [draftId]
/// * [outcome]
/// * [versionId]
/// * [versionNo]
/// * [organizationId]
/// * [actedBy] - The caller.
/// * [replayed]
@BuiltValue()
abstract class InstitutionRulesDraftOutcomeDto
    implements
        Built<InstitutionRulesDraftOutcomeDto,
            InstitutionRulesDraftOutcomeDtoBuilder> {
  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  @BuiltValueField(wireName: r'outcome')
  InstitutionRulesDraftOutcomeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  published,  rejected,  withdrawn,  };

  @BuiltValueField(wireName: r'version_id')
  String? get versionId;

  @BuiltValueField(wireName: r'version_no')
  num? get versionNo;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// The caller.
  @BuiltValueField(wireName: r'acted_by')
  String get actedBy;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  InstitutionRulesDraftOutcomeDto._();

  factory InstitutionRulesDraftOutcomeDto(
          [void updates(InstitutionRulesDraftOutcomeDtoBuilder b)]) =
      _$InstitutionRulesDraftOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesDraftOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesDraftOutcomeDto> get serializer =>
      _$InstitutionRulesDraftOutcomeDtoSerializer();
}

class _$InstitutionRulesDraftOutcomeDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesDraftOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesDraftOutcomeDto,
    _$InstitutionRulesDraftOutcomeDto
  ];

  @override
  final String wireName = r'InstitutionRulesDraftOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesDraftOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(InstitutionRulesDraftOutcomeDtoOutcomeEnum),
    );
    if (object.versionId != null) {
      yield r'version_id';
      yield serializers.serialize(
        object.versionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.versionNo != null) {
      yield r'version_no';
      yield serializers.serialize(
        object.versionNo,
        specifiedType: const FullType.nullable(num),
      );
    }
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'acted_by';
    yield serializers.serialize(
      object.actedBy,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesDraftOutcomeDto object, {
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
    required InstitutionRulesDraftOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(InstitutionRulesDraftOutcomeDtoOutcomeEnum),
          ) as InstitutionRulesDraftOutcomeDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.versionId = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.versionNo = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'acted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.actedBy = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesDraftOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesDraftOutcomeDtoBuilder();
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

class InstitutionRulesDraftOutcomeDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const InstitutionRulesDraftOutcomeDtoOutcomeEnum published =
      _$institutionRulesDraftOutcomeDtoOutcomeEnum_published;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const InstitutionRulesDraftOutcomeDtoOutcomeEnum rejected =
      _$institutionRulesDraftOutcomeDtoOutcomeEnum_rejected;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const InstitutionRulesDraftOutcomeDtoOutcomeEnum withdrawn =
      _$institutionRulesDraftOutcomeDtoOutcomeEnum_withdrawn;

  static Serializer<InstitutionRulesDraftOutcomeDtoOutcomeEnum>
      get serializer => _$institutionRulesDraftOutcomeDtoOutcomeEnumSerializer;

  const InstitutionRulesDraftOutcomeDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<InstitutionRulesDraftOutcomeDtoOutcomeEnum> get values =>
      _$institutionRulesDraftOutcomeDtoOutcomeEnumValues;
  static InstitutionRulesDraftOutcomeDtoOutcomeEnum valueOf(String name) =>
      _$institutionRulesDraftOutcomeDtoOutcomeEnumValueOf(name);
}
