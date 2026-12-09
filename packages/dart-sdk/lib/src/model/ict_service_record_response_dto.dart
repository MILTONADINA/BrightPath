//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_service_approved_reference_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_service_record_response_dto.g.dart';

/// IctServiceRecordResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [name]
/// * [ownerId]
/// * [status]
/// * [approvedReference]
/// * [providerAccountRef]
/// * [environment]
/// * [separateAuthorityDependencies]
/// * [grantsProviderActivation] - A service record never grants provider activation
/// * [grantsSecretAccess] - A service record never grants secret access
/// * [version]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class IctServiceRecordResponseDto
    implements
        Built<IctServiceRecordResponseDto, IctServiceRecordResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'owner_id')
  String get ownerId;

  @BuiltValueField(wireName: r'status')
  IctServiceRecordResponseDtoStatusEnum get status;
  // enum statusEnum {  planned,  in_use,  retired,  };

  @BuiltValueField(wireName: r'approved_reference')
  IctServiceApprovedReferenceDto? get approvedReference;

  @BuiltValueField(wireName: r'provider_account_ref')
  String? get providerAccountRef;

  @BuiltValueField(wireName: r'environment')
  String? get environment;

  @BuiltValueField(wireName: r'separate_authority_dependencies')
  BuiltList<IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum>
  get separateAuthorityDependencies;
  // enum separateAuthorityDependenciesEnum {  BP-INT-PROVIDER-001,  BP-RELEASE-ACTIVATION-001,  BP-IDENTITY-RECOVERY-001,  BP-ICT-INTEGRATION-ADMIN-001,  };

  /// A service record never grants provider activation
  @BuiltValueField(wireName: r'grants_provider_activation')
  bool get grantsProviderActivation;

  /// A service record never grants secret access
  @BuiltValueField(wireName: r'grants_secret_access')
  bool get grantsSecretAccess;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  IctServiceRecordResponseDto._();

  factory IctServiceRecordResponseDto([
    void updates(IctServiceRecordResponseDtoBuilder b),
  ]) = _$IctServiceRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctServiceRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctServiceRecordResponseDto> get serializer =>
      _$IctServiceRecordResponseDtoSerializer();
}

class _$IctServiceRecordResponseDtoSerializer
    implements PrimitiveSerializer<IctServiceRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    IctServiceRecordResponseDto,
    _$IctServiceRecordResponseDto,
  ];

  @override
  final String wireName = r'IctServiceRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctServiceRecordResponseDto object, {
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
      specifiedType: const FullType(IctServiceRecordResponseDtoStatusEnum),
    );
    yield r'approved_reference';
    yield object.approvedReference == null
        ? null
        : serializers.serialize(
            object.approvedReference,
            specifiedType: const FullType.nullable(
              IctServiceApprovedReferenceDto,
            ),
          );
    yield r'provider_account_ref';
    yield object.providerAccountRef == null
        ? null
        : serializers.serialize(
            object.providerAccountRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'environment';
    yield object.environment == null
        ? null
        : serializers.serialize(
            object.environment,
            specifiedType: const FullType.nullable(String),
          );
    yield r'separate_authority_dependencies';
    yield serializers.serialize(
      object.separateAuthorityDependencies,
      specifiedType: const FullType(BuiltList, [
        FullType(IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum),
      ]),
    );
    yield r'grants_provider_activation';
    yield serializers.serialize(
      object.grantsProviderActivation,
      specifiedType: const FullType(bool),
    );
    yield r'grants_secret_access';
    yield serializers.serialize(
      object.grantsSecretAccess,
      specifiedType: const FullType(bool),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctServiceRecordResponseDto object, {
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
    required IctServiceRecordResponseDtoBuilder result,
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
                      IctServiceRecordResponseDtoStatusEnum,
                    ),
                  )
                  as IctServiceRecordResponseDtoStatusEnum;
          result.status = valueDes;
          break;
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
        case r'separate_authority_dependencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum
                  >;
          result.separateAuthorityDependencies.replace(valueDes);
          break;
        case r'grants_provider_activation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.grantsProviderActivation = valueDes;
          break;
        case r'grants_secret_access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.grantsSecretAccess = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctServiceRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctServiceRecordResponseDtoBuilder();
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

class IctServiceRecordResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'planned')
  static const IctServiceRecordResponseDtoStatusEnum planned =
      _$ictServiceRecordResponseDtoStatusEnum_planned;
  @BuiltValueEnumConst(wireName: r'in_use')
  static const IctServiceRecordResponseDtoStatusEnum inUse =
      _$ictServiceRecordResponseDtoStatusEnum_inUse;
  @BuiltValueEnumConst(wireName: r'retired')
  static const IctServiceRecordResponseDtoStatusEnum retired =
      _$ictServiceRecordResponseDtoStatusEnum_retired;

  static Serializer<IctServiceRecordResponseDtoStatusEnum> get serializer =>
      _$ictServiceRecordResponseDtoStatusEnumSerializer;

  const IctServiceRecordResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<IctServiceRecordResponseDtoStatusEnum> get values =>
      _$ictServiceRecordResponseDtoStatusEnumValues;
  static IctServiceRecordResponseDtoStatusEnum valueOf(String name) =>
      _$ictServiceRecordResponseDtoStatusEnumValueOf(name);
}

class IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BP-INT-PROVIDER-001')
  static const IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum
  bPINTPROVIDER001 =
      _$ictServiceRecordResponseDtoSeparateAuthorityDependenciesEnum_bPINTPROVIDER001;
  @BuiltValueEnumConst(wireName: r'BP-RELEASE-ACTIVATION-001')
  static const IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum
  bPRELEASEACTIVATION001 =
      _$ictServiceRecordResponseDtoSeparateAuthorityDependenciesEnum_bPRELEASEACTIVATION001;
  @BuiltValueEnumConst(wireName: r'BP-IDENTITY-RECOVERY-001')
  static const IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum
  bPIDENTITYRECOVERY001 =
      _$ictServiceRecordResponseDtoSeparateAuthorityDependenciesEnum_bPIDENTITYRECOVERY001;
  @BuiltValueEnumConst(wireName: r'BP-ICT-INTEGRATION-ADMIN-001')
  static const IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum
  bPICTINTEGRATIONADMIN001 =
      _$ictServiceRecordResponseDtoSeparateAuthorityDependenciesEnum_bPICTINTEGRATIONADMIN001;

  static Serializer<
    IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum
  >
  get serializer =>
      _$ictServiceRecordResponseDtoSeparateAuthorityDependenciesEnumSerializer;

  const IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum._(
    String name,
  ) : super(name);

  static BuiltSet<IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum>
  get values =>
      _$ictServiceRecordResponseDtoSeparateAuthorityDependenciesEnumValues;
  static IctServiceRecordResponseDtoSeparateAuthorityDependenciesEnum valueOf(
    String name,
  ) => _$ictServiceRecordResponseDtoSeparateAuthorityDependenciesEnumValueOf(
    name,
  );
}
