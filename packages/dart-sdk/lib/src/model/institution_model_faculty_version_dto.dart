//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_faculty_version_dto.g.dart';

/// InstitutionModelFacultyVersionDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [stableId] - Stable faculty identity.
/// * [versionNo]
/// * [supersedesId]
/// * [facultyName]
/// * [facultyCode]
/// * [description]
/// * [publicationState]
/// * [publishedAt]
/// * [createdAt]
/// * [authorityEffect] - A structure version never grants access or authority.
@BuiltValue()
abstract class InstitutionModelFacultyVersionDto
    implements
        Built<
          InstitutionModelFacultyVersionDto,
          InstitutionModelFacultyVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Stable faculty identity.
  @BuiltValueField(wireName: r'stable_id')
  String get stableId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'faculty_name')
  String get facultyName;

  @BuiltValueField(wireName: r'faculty_code')
  String get facultyCode;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'publication_state')
  InstitutionModelFacultyVersionDtoPublicationStateEnum get publicationState;
  // enum publicationStateEnum {  draft,  published,  };

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// A structure version never grants access or authority.
  @BuiltValueField(wireName: r'authority_effect')
  InstitutionModelFacultyVersionDtoAuthorityEffectEnum get authorityEffect;
  // enum authorityEffectEnum {  none,  };

  InstitutionModelFacultyVersionDto._();

  factory InstitutionModelFacultyVersionDto([
    void updates(InstitutionModelFacultyVersionDtoBuilder b),
  ]) = _$InstitutionModelFacultyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelFacultyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelFacultyVersionDto> get serializer =>
      _$InstitutionModelFacultyVersionDtoSerializer();
}

class _$InstitutionModelFacultyVersionDtoSerializer
    implements PrimitiveSerializer<InstitutionModelFacultyVersionDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelFacultyVersionDto,
    _$InstitutionModelFacultyVersionDto,
  ];

  @override
  final String wireName = r'InstitutionModelFacultyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelFacultyVersionDto object, {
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
    yield r'faculty_name';
    yield serializers.serialize(
      object.facultyName,
      specifiedType: const FullType(String),
    );
    yield r'faculty_code';
    yield serializers.serialize(
      object.facultyCode,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publication_state';
    yield serializers.serialize(
      object.publicationState,
      specifiedType: const FullType(
        InstitutionModelFacultyVersionDtoPublicationStateEnum,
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
        InstitutionModelFacultyVersionDtoAuthorityEffectEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelFacultyVersionDto object, {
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
    required InstitutionModelFacultyVersionDtoBuilder result,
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
        case r'faculty_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.facultyName = valueDes;
          break;
        case r'faculty_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.facultyCode = valueDes;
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
        case r'publication_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelFacultyVersionDtoPublicationStateEnum,
                    ),
                  )
                  as InstitutionModelFacultyVersionDtoPublicationStateEnum;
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
                      InstitutionModelFacultyVersionDtoAuthorityEffectEnum,
                    ),
                  )
                  as InstitutionModelFacultyVersionDtoAuthorityEffectEnum;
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
  InstitutionModelFacultyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelFacultyVersionDtoBuilder();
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

class InstitutionModelFacultyVersionDtoPublicationStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const InstitutionModelFacultyVersionDtoPublicationStateEnum draft =
      _$institutionModelFacultyVersionDtoPublicationStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const InstitutionModelFacultyVersionDtoPublicationStateEnum published =
      _$institutionModelFacultyVersionDtoPublicationStateEnum_published;

  static Serializer<InstitutionModelFacultyVersionDtoPublicationStateEnum>
  get serializer =>
      _$institutionModelFacultyVersionDtoPublicationStateEnumSerializer;

  const InstitutionModelFacultyVersionDtoPublicationStateEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelFacultyVersionDtoPublicationStateEnum>
  get values => _$institutionModelFacultyVersionDtoPublicationStateEnumValues;
  static InstitutionModelFacultyVersionDtoPublicationStateEnum valueOf(
    String name,
  ) => _$institutionModelFacultyVersionDtoPublicationStateEnumValueOf(name);
}

class InstitutionModelFacultyVersionDtoAuthorityEffectEnum extends EnumClass {
  /// A structure version never grants access or authority.
  @BuiltValueEnumConst(wireName: r'none')
  static const InstitutionModelFacultyVersionDtoAuthorityEffectEnum none =
      _$institutionModelFacultyVersionDtoAuthorityEffectEnum_none;

  static Serializer<InstitutionModelFacultyVersionDtoAuthorityEffectEnum>
  get serializer =>
      _$institutionModelFacultyVersionDtoAuthorityEffectEnumSerializer;

  const InstitutionModelFacultyVersionDtoAuthorityEffectEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelFacultyVersionDtoAuthorityEffectEnum>
  get values => _$institutionModelFacultyVersionDtoAuthorityEffectEnumValues;
  static InstitutionModelFacultyVersionDtoAuthorityEffectEnum valueOf(
    String name,
  ) => _$institutionModelFacultyVersionDtoAuthorityEffectEnumValueOf(name);
}
