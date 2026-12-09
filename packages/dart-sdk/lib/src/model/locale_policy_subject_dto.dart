//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_subject_dto.g.dart';

/// LocalePolicySubjectDto
///
/// Properties:
/// * [id]
/// * [subjectKey] - Stable identity across versions
/// * [organizationId]
/// * [code]
/// * [name]
/// * [curriculumVersion]
/// * [schemaVariantId]
/// * [status]
/// * [versionNo]
/// * [priorVersionId]
/// * [effectiveFrom] - School-calendar date
/// * [effectiveTo]
@BuiltValue()
abstract class LocalePolicySubjectDto
    implements Built<LocalePolicySubjectDto, LocalePolicySubjectDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Stable identity across versions
  @BuiltValueField(wireName: r'subject_key')
  String get subjectKey;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'curriculum_version')
  String get curriculumVersion;

  @BuiltValueField(wireName: r'schema_variant_id')
  String get schemaVariantId;

  @BuiltValueField(wireName: r'status')
  LocalePolicySubjectDtoStatusEnum get status;
  // enum statusEnum {  active,  superseded,  archived,  };

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'prior_version_id')
  String? get priorVersionId;

  /// School-calendar date
  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  Date? get effectiveTo;

  LocalePolicySubjectDto._();

  factory LocalePolicySubjectDto([
    void updates(LocalePolicySubjectDtoBuilder b),
  ]) = _$LocalePolicySubjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySubjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySubjectDto> get serializer =>
      _$LocalePolicySubjectDtoSerializer();
}

class _$LocalePolicySubjectDtoSerializer
    implements PrimitiveSerializer<LocalePolicySubjectDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySubjectDto,
    _$LocalePolicySubjectDto,
  ];

  @override
  final String wireName = r'LocalePolicySubjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySubjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'subject_key';
    yield serializers.serialize(
      object.subjectKey,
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
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LocalePolicySubjectDtoStatusEnum),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    if (object.priorVersionId != null) {
      yield r'prior_version_id';
      yield serializers.serialize(
        object.priorVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(Date),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicySubjectDto object, {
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
    required LocalePolicySubjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'subject_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectKey = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicySubjectDtoStatusEnum,
                    ),
                  )
                  as LocalePolicySubjectDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'prior_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorVersionId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicySubjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySubjectDtoBuilder();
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

class LocalePolicySubjectDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const LocalePolicySubjectDtoStatusEnum active =
      _$localePolicySubjectDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LocalePolicySubjectDtoStatusEnum superseded =
      _$localePolicySubjectDtoStatusEnum_superseded;
  @BuiltValueEnumConst(wireName: r'archived')
  static const LocalePolicySubjectDtoStatusEnum archived =
      _$localePolicySubjectDtoStatusEnum_archived;

  static Serializer<LocalePolicySubjectDtoStatusEnum> get serializer =>
      _$localePolicySubjectDtoStatusEnumSerializer;

  const LocalePolicySubjectDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LocalePolicySubjectDtoStatusEnum> get values =>
      _$localePolicySubjectDtoStatusEnumValues;
  static LocalePolicySubjectDtoStatusEnum valueOf(String name) =>
      _$localePolicySubjectDtoStatusEnumValueOf(name);
}
