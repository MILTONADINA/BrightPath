//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_department_version_dto.g.dart';

/// InstitutionModelDepartmentVersionDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [stableId]
/// * [versionNo]
/// * [supersedesId]
/// * [departmentName]
/// * [departmentCode]
/// * [description]
/// * [structureModel]
/// * [structureRuleRef]
/// * [facultyVersionId]
/// * [parentDepartmentVersionId]
/// * [publicationState]
/// * [publishedAt]
/// * [createdAt]
/// * [authorityEffect]
@BuiltValue()
abstract class InstitutionModelDepartmentVersionDto
    implements
        Built<
          InstitutionModelDepartmentVersionDto,
          InstitutionModelDepartmentVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'stable_id')
  String get stableId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'department_name')
  String get departmentName;

  @BuiltValueField(wireName: r'department_code')
  String get departmentCode;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'structure_model')
  InstitutionModelDepartmentVersionDtoStructureModelEnum get structureModel;
  // enum structureModelEnum {  flat,  parented,  };

  @BuiltValueField(wireName: r'structure_rule_ref')
  String get structureRuleRef;

  @BuiltValueField(wireName: r'faculty_version_id')
  String? get facultyVersionId;

  @BuiltValueField(wireName: r'parent_department_version_id')
  String? get parentDepartmentVersionId;

  @BuiltValueField(wireName: r'publication_state')
  InstitutionModelDepartmentVersionDtoPublicationStateEnum get publicationState;
  // enum publicationStateEnum {  draft,  published,  };

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'authority_effect')
  InstitutionModelDepartmentVersionDtoAuthorityEffectEnum get authorityEffect;
  // enum authorityEffectEnum {  none,  };

  InstitutionModelDepartmentVersionDto._();

  factory InstitutionModelDepartmentVersionDto([
    void updates(InstitutionModelDepartmentVersionDtoBuilder b),
  ]) = _$InstitutionModelDepartmentVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelDepartmentVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelDepartmentVersionDto> get serializer =>
      _$InstitutionModelDepartmentVersionDtoSerializer();
}

class _$InstitutionModelDepartmentVersionDtoSerializer
    implements PrimitiveSerializer<InstitutionModelDepartmentVersionDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelDepartmentVersionDto,
    _$InstitutionModelDepartmentVersionDto,
  ];

  @override
  final String wireName = r'InstitutionModelDepartmentVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelDepartmentVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'stable_id';
    yield serializers.serialize(
      object.stableId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'department_name';
    yield serializers.serialize(
      object.departmentName,
      specifiedType: const FullType(String),
    );
    yield r'department_code';
    yield serializers.serialize(
      object.departmentCode,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'structure_model';
    yield serializers.serialize(
      object.structureModel,
      specifiedType: const FullType(
        InstitutionModelDepartmentVersionDtoStructureModelEnum,
      ),
    );
    yield r'structure_rule_ref';
    yield serializers.serialize(
      object.structureRuleRef,
      specifiedType: const FullType(String),
    );
    yield r'faculty_version_id';
    yield object.facultyVersionId == null
        ? null
        : serializers.serialize(
            object.facultyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'parent_department_version_id';
    yield object.parentDepartmentVersionId == null
        ? null
        : serializers.serialize(
            object.parentDepartmentVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publication_state';
    yield serializers.serialize(
      object.publicationState,
      specifiedType: const FullType(
        InstitutionModelDepartmentVersionDtoPublicationStateEnum,
      ),
    );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'authority_effect';
    yield serializers.serialize(
      object.authorityEffect,
      specifiedType: const FullType(
        InstitutionModelDepartmentVersionDtoAuthorityEffectEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelDepartmentVersionDto object, {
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
    required InstitutionModelDepartmentVersionDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'stable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stableId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'department_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentName = valueDes;
          break;
        case r'department_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentCode = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'structure_model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelDepartmentVersionDtoStructureModelEnum,
                    ),
                  )
                  as InstitutionModelDepartmentVersionDtoStructureModelEnum;
          result.structureModel = valueDes;
          break;
        case r'structure_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.structureRuleRef = valueDes;
          break;
        case r'faculty_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.facultyVersionId = valueDes;
          break;
        case r'parent_department_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentDepartmentVersionId = valueDes;
          break;
        case r'publication_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelDepartmentVersionDtoPublicationStateEnum,
                    ),
                  )
                  as InstitutionModelDepartmentVersionDtoPublicationStateEnum;
          result.publicationState = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'authority_effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelDepartmentVersionDtoAuthorityEffectEnum,
                    ),
                  )
                  as InstitutionModelDepartmentVersionDtoAuthorityEffectEnum;
          result.authorityEffect = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelDepartmentVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelDepartmentVersionDtoBuilder();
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

class InstitutionModelDepartmentVersionDtoStructureModelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'flat')
  static const InstitutionModelDepartmentVersionDtoStructureModelEnum flat =
      _$institutionModelDepartmentVersionDtoStructureModelEnum_flat;
  @BuiltValueEnumConst(wireName: r'parented')
  static const InstitutionModelDepartmentVersionDtoStructureModelEnum parented =
      _$institutionModelDepartmentVersionDtoStructureModelEnum_parented;

  static Serializer<InstitutionModelDepartmentVersionDtoStructureModelEnum>
  get serializer =>
      _$institutionModelDepartmentVersionDtoStructureModelEnumSerializer;

  const InstitutionModelDepartmentVersionDtoStructureModelEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelDepartmentVersionDtoStructureModelEnum>
  get values => _$institutionModelDepartmentVersionDtoStructureModelEnumValues;
  static InstitutionModelDepartmentVersionDtoStructureModelEnum valueOf(
    String name,
  ) => _$institutionModelDepartmentVersionDtoStructureModelEnumValueOf(name);
}

class InstitutionModelDepartmentVersionDtoPublicationStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const InstitutionModelDepartmentVersionDtoPublicationStateEnum draft =
      _$institutionModelDepartmentVersionDtoPublicationStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const InstitutionModelDepartmentVersionDtoPublicationStateEnum
  published =
      _$institutionModelDepartmentVersionDtoPublicationStateEnum_published;

  static Serializer<InstitutionModelDepartmentVersionDtoPublicationStateEnum>
  get serializer =>
      _$institutionModelDepartmentVersionDtoPublicationStateEnumSerializer;

  const InstitutionModelDepartmentVersionDtoPublicationStateEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelDepartmentVersionDtoPublicationStateEnum>
  get values =>
      _$institutionModelDepartmentVersionDtoPublicationStateEnumValues;
  static InstitutionModelDepartmentVersionDtoPublicationStateEnum valueOf(
    String name,
  ) => _$institutionModelDepartmentVersionDtoPublicationStateEnumValueOf(name);
}

class InstitutionModelDepartmentVersionDtoAuthorityEffectEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const InstitutionModelDepartmentVersionDtoAuthorityEffectEnum none =
      _$institutionModelDepartmentVersionDtoAuthorityEffectEnum_none;

  static Serializer<InstitutionModelDepartmentVersionDtoAuthorityEffectEnum>
  get serializer =>
      _$institutionModelDepartmentVersionDtoAuthorityEffectEnumSerializer;

  const InstitutionModelDepartmentVersionDtoAuthorityEffectEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelDepartmentVersionDtoAuthorityEffectEnum>
  get values => _$institutionModelDepartmentVersionDtoAuthorityEffectEnumValues;
  static InstitutionModelDepartmentVersionDtoAuthorityEffectEnum valueOf(
    String name,
  ) => _$institutionModelDepartmentVersionDtoAuthorityEffectEnumValueOf(name);
}
