//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_taxonomy_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_institution_response_dto.g.dart';

/// InstitutionModelInstitutionResponseDto
///
/// Properties:
/// * [organizationId]
/// * [organizationType]
/// * [schoolId]
/// * [taxonomy]
/// * [enabledOperations] - Always empty: a classification enables nothing.
@BuiltValue()
abstract class InstitutionModelInstitutionResponseDto
    implements
        Built<
          InstitutionModelInstitutionResponseDto,
          InstitutionModelInstitutionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'organization_type')
  InstitutionModelInstitutionResponseDtoOrganizationTypeEnum
  get organizationType;
  // enum organizationTypeEnum {  school,  };

  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  @BuiltValueField(wireName: r'taxonomy')
  InstitutionModelTaxonomyVersionResponseDto get taxonomy;

  /// Always empty: a classification enables nothing.
  @BuiltValueField(wireName: r'enabled_operations')
  BuiltList<String> get enabledOperations;

  InstitutionModelInstitutionResponseDto._();

  factory InstitutionModelInstitutionResponseDto([
    void updates(InstitutionModelInstitutionResponseDtoBuilder b),
  ]) = _$InstitutionModelInstitutionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelInstitutionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelInstitutionResponseDto> get serializer =>
      _$InstitutionModelInstitutionResponseDtoSerializer();
}

class _$InstitutionModelInstitutionResponseDtoSerializer
    implements PrimitiveSerializer<InstitutionModelInstitutionResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelInstitutionResponseDto,
    _$InstitutionModelInstitutionResponseDto,
  ];

  @override
  final String wireName = r'InstitutionModelInstitutionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelInstitutionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'organization_type';
    yield serializers.serialize(
      object.organizationType,
      specifiedType: const FullType(
        InstitutionModelInstitutionResponseDtoOrganizationTypeEnum,
      ),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'taxonomy';
    yield serializers.serialize(
      object.taxonomy,
      specifiedType: const FullType(InstitutionModelTaxonomyVersionResponseDto),
    );
    yield r'enabled_operations';
    yield serializers.serialize(
      object.enabledOperations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelInstitutionResponseDto object, {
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
    required InstitutionModelInstitutionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'organization_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelInstitutionResponseDtoOrganizationTypeEnum,
                    ),
                  )
                  as InstitutionModelInstitutionResponseDtoOrganizationTypeEnum;
          result.organizationType = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'taxonomy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelTaxonomyVersionResponseDto,
                    ),
                  )
                  as InstitutionModelTaxonomyVersionResponseDto;
          result.taxonomy.replace(valueDes);
          break;
        case r'enabled_operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.enabledOperations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelInstitutionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelInstitutionResponseDtoBuilder();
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

class InstitutionModelInstitutionResponseDtoOrganizationTypeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'school')
  static const InstitutionModelInstitutionResponseDtoOrganizationTypeEnum
  school = _$institutionModelInstitutionResponseDtoOrganizationTypeEnum_school;

  static Serializer<InstitutionModelInstitutionResponseDtoOrganizationTypeEnum>
  get serializer =>
      _$institutionModelInstitutionResponseDtoOrganizationTypeEnumSerializer;

  const InstitutionModelInstitutionResponseDtoOrganizationTypeEnum._(
    String name,
  ) : super(name);

  static BuiltSet<InstitutionModelInstitutionResponseDtoOrganizationTypeEnum>
  get values =>
      _$institutionModelInstitutionResponseDtoOrganizationTypeEnumValues;
  static InstitutionModelInstitutionResponseDtoOrganizationTypeEnum valueOf(
    String name,
  ) =>
      _$institutionModelInstitutionResponseDtoOrganizationTypeEnumValueOf(name);
}
