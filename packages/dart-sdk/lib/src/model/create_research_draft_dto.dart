//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_research_draft_dto.g.dart';

/// CreateResearchDraftDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [baseVersion] - Version this revision extends; null for the first draft
/// * [contentDigest] - SHA-256 of the exact bytes (lowercase hex)
/// * [objectRef] - Opaque reference to the quarantined object (never a URL)
/// * [classification] - IP and data classification (required; no default)
/// * [retentionDays] - Retention period in days set by policy (required; no default)
/// * [subjects] - Ethics subject classes this revision was collected under (FR-007 gate; required)
/// * [siteIds] - Sites this revision was collected at
@BuiltValue()
abstract class CreateResearchDraftDto
    implements Built<CreateResearchDraftDto, CreateResearchDraftDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version this revision extends; null for the first draft
  @BuiltValueField(wireName: r'base_version')
  JsonObject? get baseVersion;

  /// SHA-256 of the exact bytes (lowercase hex)
  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  /// Opaque reference to the quarantined object (never a URL)
  @BuiltValueField(wireName: r'object_ref')
  String get objectRef;

  /// IP and data classification (required; no default)
  @BuiltValueField(wireName: r'classification')
  CreateResearchDraftDtoClassificationEnum get classification;
  // enum classificationEnum {  confidential,  ip_restricted,  };

  /// Retention period in days set by policy (required; no default)
  @BuiltValueField(wireName: r'retention_days')
  num get retentionDays;

  /// Ethics subject classes this revision was collected under (FR-007 gate; required)
  @BuiltValueField(wireName: r'subjects')
  BuiltList<CreateResearchDraftDtoSubjectsEnum> get subjects;
  // enum subjectsEnum {  people,  animals,  sensitive_data,  hazardous_work,  external_site,  };

  /// Sites this revision was collected at
  @BuiltValueField(wireName: r'site_ids')
  BuiltList<String>? get siteIds;

  CreateResearchDraftDto._();

  factory CreateResearchDraftDto([
    void updates(CreateResearchDraftDtoBuilder b),
  ]) = _$CreateResearchDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateResearchDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateResearchDraftDto> get serializer =>
      _$CreateResearchDraftDtoSerializer();
}

class _$CreateResearchDraftDtoSerializer
    implements PrimitiveSerializer<CreateResearchDraftDto> {
  @override
  final Iterable<Type> types = const [
    CreateResearchDraftDto,
    _$CreateResearchDraftDto,
  ];

  @override
  final String wireName = r'CreateResearchDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateResearchDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'object_ref';
    yield serializers.serialize(
      object.objectRef,
      specifiedType: const FullType(String),
    );
    yield r'classification';
    yield serializers.serialize(
      object.classification,
      specifiedType: const FullType(CreateResearchDraftDtoClassificationEnum),
    );
    yield r'retention_days';
    yield serializers.serialize(
      object.retentionDays,
      specifiedType: const FullType(num),
    );
    yield r'subjects';
    yield serializers.serialize(
      object.subjects,
      specifiedType: const FullType(BuiltList, [
        FullType(CreateResearchDraftDtoSubjectsEnum),
      ]),
    );
    if (object.siteIds != null) {
      yield r'site_ids';
      yield serializers.serialize(
        object.siteIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateResearchDraftDto object, {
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
    required CreateResearchDraftDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        case r'content_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'object_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectRef = valueDes;
          break;
        case r'classification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateResearchDraftDtoClassificationEnum,
                    ),
                  )
                  as CreateResearchDraftDtoClassificationEnum;
          result.classification = valueDes;
          break;
        case r'retention_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.retentionDays = valueDes;
          break;
        case r'subjects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateResearchDraftDtoSubjectsEnum),
                    ]),
                  )
                  as BuiltList<CreateResearchDraftDtoSubjectsEnum>;
          result.subjects.replace(valueDes);
          break;
        case r'site_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.siteIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateResearchDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateResearchDraftDtoBuilder();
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

class CreateResearchDraftDtoClassificationEnum extends EnumClass {
  /// IP and data classification (required; no default)
  @BuiltValueEnumConst(wireName: r'confidential')
  static const CreateResearchDraftDtoClassificationEnum confidential =
      _$createResearchDraftDtoClassificationEnum_confidential;

  /// IP and data classification (required; no default)
  @BuiltValueEnumConst(wireName: r'ip_restricted')
  static const CreateResearchDraftDtoClassificationEnum ipRestricted =
      _$createResearchDraftDtoClassificationEnum_ipRestricted;

  static Serializer<CreateResearchDraftDtoClassificationEnum> get serializer =>
      _$createResearchDraftDtoClassificationEnumSerializer;

  const CreateResearchDraftDtoClassificationEnum._(String name) : super(name);

  static BuiltSet<CreateResearchDraftDtoClassificationEnum> get values =>
      _$createResearchDraftDtoClassificationEnumValues;
  static CreateResearchDraftDtoClassificationEnum valueOf(String name) =>
      _$createResearchDraftDtoClassificationEnumValueOf(name);
}

class CreateResearchDraftDtoSubjectsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'people')
  static const CreateResearchDraftDtoSubjectsEnum people =
      _$createResearchDraftDtoSubjectsEnum_people;
  @BuiltValueEnumConst(wireName: r'animals')
  static const CreateResearchDraftDtoSubjectsEnum animals =
      _$createResearchDraftDtoSubjectsEnum_animals;
  @BuiltValueEnumConst(wireName: r'sensitive_data')
  static const CreateResearchDraftDtoSubjectsEnum sensitiveData =
      _$createResearchDraftDtoSubjectsEnum_sensitiveData;
  @BuiltValueEnumConst(wireName: r'hazardous_work')
  static const CreateResearchDraftDtoSubjectsEnum hazardousWork =
      _$createResearchDraftDtoSubjectsEnum_hazardousWork;
  @BuiltValueEnumConst(wireName: r'external_site')
  static const CreateResearchDraftDtoSubjectsEnum externalSite =
      _$createResearchDraftDtoSubjectsEnum_externalSite;

  static Serializer<CreateResearchDraftDtoSubjectsEnum> get serializer =>
      _$createResearchDraftDtoSubjectsEnumSerializer;

  const CreateResearchDraftDtoSubjectsEnum._(String name) : super(name);

  static BuiltSet<CreateResearchDraftDtoSubjectsEnum> get values =>
      _$createResearchDraftDtoSubjectsEnumValues;
  static CreateResearchDraftDtoSubjectsEnum valueOf(String name) =>
      _$createResearchDraftDtoSubjectsEnumValueOf(name);
}
