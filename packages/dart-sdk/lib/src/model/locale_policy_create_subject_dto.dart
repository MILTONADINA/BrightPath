//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_create_subject_dto.g.dart';

/// LocalePolicyCreateSubjectDto
///
/// Properties:
/// * [intentId]
/// * [name] - Any script; never truncated
/// * [curriculumVersion] - The school's own curriculum version label
/// * [schemaVariantId] - Explicitly selected, admitted curriculum variant
/// * [effectiveFrom] - ISO date in the school calendar (BP-GLOBAL-AC-006)
/// * [organizationId] - Target school (ADR-006 leaf); checked against your scope
/// * [code] - Unique per school after normalisation
@BuiltValue()
abstract class LocalePolicyCreateSubjectDto
    implements
        Built<
          LocalePolicyCreateSubjectDto,
          LocalePolicyCreateSubjectDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Any script; never truncated
  @BuiltValueField(wireName: r'name')
  String get name;

  /// The school's own curriculum version label
  @BuiltValueField(wireName: r'curriculum_version')
  String get curriculumVersion;

  /// Explicitly selected, admitted curriculum variant
  @BuiltValueField(wireName: r'schema_variant_id')
  String get schemaVariantId;

  /// ISO date in the school calendar (BP-GLOBAL-AC-006)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Target school (ADR-006 leaf); checked against your scope
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Unique per school after normalisation
  @BuiltValueField(wireName: r'code')
  String get code;

  LocalePolicyCreateSubjectDto._();

  factory LocalePolicyCreateSubjectDto([
    void updates(LocalePolicyCreateSubjectDtoBuilder b),
  ]) = _$LocalePolicyCreateSubjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyCreateSubjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyCreateSubjectDto> get serializer =>
      _$LocalePolicyCreateSubjectDtoSerializer();
}

class _$LocalePolicyCreateSubjectDtoSerializer
    implements PrimitiveSerializer<LocalePolicyCreateSubjectDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyCreateSubjectDto,
    _$LocalePolicyCreateSubjectDto,
  ];

  @override
  final String wireName = r'LocalePolicyCreateSubjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyCreateSubjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'curriculum_version';
    yield serializers.serialize(
      object.curriculumVersion,
      specifiedType: const FullType(String),
    );
    yield r'schema_variant_id';
    yield serializers.serialize(
      object.schemaVariantId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyCreateSubjectDto object, {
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
    required LocalePolicyCreateSubjectDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'curriculum_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.curriculumVersion = valueDes;
          break;
        case r'schema_variant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVariantId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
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
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyCreateSubjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyCreateSubjectDtoBuilder();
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
