//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_service_approved_reference_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_service_create_dto.g.dart';

/// IctServiceCreateDto
///
/// Properties:
/// * [approvedReference]
/// * [providerAccountRef] - Opaque reference to the current provider account; never a credential
/// * [environment] - Opaque reference to the current environment
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [organizationId] - ADR-006 leaf school; must be granted to the caller
/// * [name]
/// * [ownerId] - Profile that owns the dependency (same tenant and school)
/// * [status]
/// * [separateAuthorityDependencies]
@BuiltValue()
abstract class IctServiceCreateDto
    implements Built<IctServiceCreateDto, IctServiceCreateDtoBuilder> {
  @BuiltValueField(wireName: r'approved_reference')
  IctServiceApprovedReferenceDto? get approvedReference;

  /// Opaque reference to the current provider account; never a credential
  @BuiltValueField(wireName: r'provider_account_ref')
  String? get providerAccountRef;

  /// Opaque reference to the current environment
  @BuiltValueField(wireName: r'environment')
  String? get environment;

  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 leaf school; must be granted to the caller
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Profile that owns the dependency (same tenant and school)
  @BuiltValueField(wireName: r'owner_id')
  String get ownerId;

  @BuiltValueField(wireName: r'status')
  IctServiceCreateDtoStatusEnum get status;
  // enum statusEnum {  planned,  in_use,  retired,  };

  @BuiltValueField(wireName: r'separate_authority_dependencies')
  BuiltList<IctServiceCreateDtoSeparateAuthorityDependenciesEnum>
  get separateAuthorityDependencies;
  // enum separateAuthorityDependenciesEnum {  BP-INT-PROVIDER-001,  BP-RELEASE-ACTIVATION-001,  BP-IDENTITY-RECOVERY-001,  BP-ICT-INTEGRATION-ADMIN-001,  };

  IctServiceCreateDto._();

  factory IctServiceCreateDto([void updates(IctServiceCreateDtoBuilder b)]) =
      _$IctServiceCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctServiceCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctServiceCreateDto> get serializer =>
      _$IctServiceCreateDtoSerializer();
}

class _$IctServiceCreateDtoSerializer
    implements PrimitiveSerializer<IctServiceCreateDto> {
  @override
  final Iterable<Type> types = const [
    IctServiceCreateDto,
    _$IctServiceCreateDto,
  ];

  @override
  final String wireName = r'IctServiceCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctServiceCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.approvedReference != null) {
      yield r'approved_reference';
      yield serializers.serialize(
        object.approvedReference,
        specifiedType: const FullType.nullable(IctServiceApprovedReferenceDto),
      );
    }
    if (object.providerAccountRef != null) {
      yield r'provider_account_ref';
      yield serializers.serialize(
        object.providerAccountRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.environment != null) {
      yield r'environment';
      yield serializers.serialize(
        object.environment,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'owner_id';
    yield serializers.serialize(
      object.ownerId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(IctServiceCreateDtoStatusEnum),
    );
    yield r'separate_authority_dependencies';
    yield serializers.serialize(
      object.separateAuthorityDependencies,
      specifiedType: const FullType(BuiltList, [
        FullType(IctServiceCreateDtoSeparateAuthorityDependenciesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctServiceCreateDto object, {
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
    required IctServiceCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'approved_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      IctServiceApprovedReferenceDto,
                    ),
                  )
                  as IctServiceApprovedReferenceDto?;
          if (valueDes == null) continue;
          result.approvedReference.replace(valueDes);
          break;
        case r'provider_account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.providerAccountRef = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.environment = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'owner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ownerId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IctServiceCreateDtoStatusEnum,
                    ),
                  )
                  as IctServiceCreateDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'separate_authority_dependencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        IctServiceCreateDtoSeparateAuthorityDependenciesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    IctServiceCreateDtoSeparateAuthorityDependenciesEnum
                  >;
          result.separateAuthorityDependencies.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctServiceCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctServiceCreateDtoBuilder();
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

class IctServiceCreateDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'planned')
  static const IctServiceCreateDtoStatusEnum planned =
      _$ictServiceCreateDtoStatusEnum_planned;
  @BuiltValueEnumConst(wireName: r'in_use')
  static const IctServiceCreateDtoStatusEnum inUse =
      _$ictServiceCreateDtoStatusEnum_inUse;
  @BuiltValueEnumConst(wireName: r'retired')
  static const IctServiceCreateDtoStatusEnum retired =
      _$ictServiceCreateDtoStatusEnum_retired;

  static Serializer<IctServiceCreateDtoStatusEnum> get serializer =>
      _$ictServiceCreateDtoStatusEnumSerializer;

  const IctServiceCreateDtoStatusEnum._(String name) : super(name);

  static BuiltSet<IctServiceCreateDtoStatusEnum> get values =>
      _$ictServiceCreateDtoStatusEnumValues;
  static IctServiceCreateDtoStatusEnum valueOf(String name) =>
      _$ictServiceCreateDtoStatusEnumValueOf(name);
}

class IctServiceCreateDtoSeparateAuthorityDependenciesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BP-INT-PROVIDER-001')
  static const IctServiceCreateDtoSeparateAuthorityDependenciesEnum
  bPINTPROVIDER001 =
      _$ictServiceCreateDtoSeparateAuthorityDependenciesEnum_bPINTPROVIDER001;
  @BuiltValueEnumConst(wireName: r'BP-RELEASE-ACTIVATION-001')
  static const IctServiceCreateDtoSeparateAuthorityDependenciesEnum
  bPRELEASEACTIVATION001 =
      _$ictServiceCreateDtoSeparateAuthorityDependenciesEnum_bPRELEASEACTIVATION001;
  @BuiltValueEnumConst(wireName: r'BP-IDENTITY-RECOVERY-001')
  static const IctServiceCreateDtoSeparateAuthorityDependenciesEnum
  bPIDENTITYRECOVERY001 =
      _$ictServiceCreateDtoSeparateAuthorityDependenciesEnum_bPIDENTITYRECOVERY001;
  @BuiltValueEnumConst(wireName: r'BP-ICT-INTEGRATION-ADMIN-001')
  static const IctServiceCreateDtoSeparateAuthorityDependenciesEnum
  bPICTINTEGRATIONADMIN001 =
      _$ictServiceCreateDtoSeparateAuthorityDependenciesEnum_bPICTINTEGRATIONADMIN001;

  static Serializer<IctServiceCreateDtoSeparateAuthorityDependenciesEnum>
  get serializer =>
      _$ictServiceCreateDtoSeparateAuthorityDependenciesEnumSerializer;

  const IctServiceCreateDtoSeparateAuthorityDependenciesEnum._(String name)
    : super(name);

  static BuiltSet<IctServiceCreateDtoSeparateAuthorityDependenciesEnum>
  get values => _$ictServiceCreateDtoSeparateAuthorityDependenciesEnumValues;
  static IctServiceCreateDtoSeparateAuthorityDependenciesEnum valueOf(
    String name,
  ) => _$ictServiceCreateDtoSeparateAuthorityDependenciesEnumValueOf(name);
}
