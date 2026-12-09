//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_service_approved_reference_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_service_update_dto.g.dart';

/// IctServiceUpdateDto
///
/// Properties:
/// * [approvedReference]
/// * [providerAccountRef] - Opaque reference to the current provider account; never a credential
/// * [environment] - Opaque reference to the current environment
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [version] - Version the caller last read (compare-and-set)
/// * [name]
/// * [ownerId]
/// * [status]
/// * [separateAuthorityDependencies]
@BuiltValue()
abstract class IctServiceUpdateDto
    implements Built<IctServiceUpdateDto, IctServiceUpdateDtoBuilder> {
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

  /// Version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'owner_id')
  String? get ownerId;

  @BuiltValueField(wireName: r'status')
  IctServiceUpdateDtoStatusEnum? get status;
  // enum statusEnum {  planned,  in_use,  retired,  };

  @BuiltValueField(wireName: r'separate_authority_dependencies')
  BuiltList<IctServiceUpdateDtoSeparateAuthorityDependenciesEnum>?
  get separateAuthorityDependencies;
  // enum separateAuthorityDependenciesEnum {  BP-INT-PROVIDER-001,  BP-RELEASE-ACTIVATION-001,  BP-IDENTITY-RECOVERY-001,  BP-ICT-INTEGRATION-ADMIN-001,  };

  IctServiceUpdateDto._();

  factory IctServiceUpdateDto([void updates(IctServiceUpdateDtoBuilder b)]) =
      _$IctServiceUpdateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctServiceUpdateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctServiceUpdateDto> get serializer =>
      _$IctServiceUpdateDtoSerializer();
}

class _$IctServiceUpdateDtoSerializer
    implements PrimitiveSerializer<IctServiceUpdateDto> {
  @override
  final Iterable<Type> types = const [
    IctServiceUpdateDto,
    _$IctServiceUpdateDto,
  ];

  @override
  final String wireName = r'IctServiceUpdateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctServiceUpdateDto object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.ownerId != null) {
      yield r'owner_id';
      yield serializers.serialize(
        object.ownerId,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(IctServiceUpdateDtoStatusEnum),
      );
    }
    if (object.separateAuthorityDependencies != null) {
      yield r'separate_authority_dependencies';
      yield serializers.serialize(
        object.separateAuthorityDependencies,
        specifiedType: const FullType(BuiltList, [
          FullType(IctServiceUpdateDtoSeparateAuthorityDependenciesEnum),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IctServiceUpdateDto object, {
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
    required IctServiceUpdateDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
                      IctServiceUpdateDtoStatusEnum,
                    ),
                  )
                  as IctServiceUpdateDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'separate_authority_dependencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        IctServiceUpdateDtoSeparateAuthorityDependenciesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    IctServiceUpdateDtoSeparateAuthorityDependenciesEnum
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
  IctServiceUpdateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctServiceUpdateDtoBuilder();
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

class IctServiceUpdateDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'planned')
  static const IctServiceUpdateDtoStatusEnum planned =
      _$ictServiceUpdateDtoStatusEnum_planned;
  @BuiltValueEnumConst(wireName: r'in_use')
  static const IctServiceUpdateDtoStatusEnum inUse =
      _$ictServiceUpdateDtoStatusEnum_inUse;
  @BuiltValueEnumConst(wireName: r'retired')
  static const IctServiceUpdateDtoStatusEnum retired =
      _$ictServiceUpdateDtoStatusEnum_retired;

  static Serializer<IctServiceUpdateDtoStatusEnum> get serializer =>
      _$ictServiceUpdateDtoStatusEnumSerializer;

  const IctServiceUpdateDtoStatusEnum._(String name) : super(name);

  static BuiltSet<IctServiceUpdateDtoStatusEnum> get values =>
      _$ictServiceUpdateDtoStatusEnumValues;
  static IctServiceUpdateDtoStatusEnum valueOf(String name) =>
      _$ictServiceUpdateDtoStatusEnumValueOf(name);
}

class IctServiceUpdateDtoSeparateAuthorityDependenciesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BP-INT-PROVIDER-001')
  static const IctServiceUpdateDtoSeparateAuthorityDependenciesEnum
  bPINTPROVIDER001 =
      _$ictServiceUpdateDtoSeparateAuthorityDependenciesEnum_bPINTPROVIDER001;
  @BuiltValueEnumConst(wireName: r'BP-RELEASE-ACTIVATION-001')
  static const IctServiceUpdateDtoSeparateAuthorityDependenciesEnum
  bPRELEASEACTIVATION001 =
      _$ictServiceUpdateDtoSeparateAuthorityDependenciesEnum_bPRELEASEACTIVATION001;
  @BuiltValueEnumConst(wireName: r'BP-IDENTITY-RECOVERY-001')
  static const IctServiceUpdateDtoSeparateAuthorityDependenciesEnum
  bPIDENTITYRECOVERY001 =
      _$ictServiceUpdateDtoSeparateAuthorityDependenciesEnum_bPIDENTITYRECOVERY001;
  @BuiltValueEnumConst(wireName: r'BP-ICT-INTEGRATION-ADMIN-001')
  static const IctServiceUpdateDtoSeparateAuthorityDependenciesEnum
  bPICTINTEGRATIONADMIN001 =
      _$ictServiceUpdateDtoSeparateAuthorityDependenciesEnum_bPICTINTEGRATIONADMIN001;

  static Serializer<IctServiceUpdateDtoSeparateAuthorityDependenciesEnum>
  get serializer =>
      _$ictServiceUpdateDtoSeparateAuthorityDependenciesEnumSerializer;

  const IctServiceUpdateDtoSeparateAuthorityDependenciesEnum._(String name)
    : super(name);

  static BuiltSet<IctServiceUpdateDtoSeparateAuthorityDependenciesEnum>
  get values => _$ictServiceUpdateDtoSeparateAuthorityDependenciesEnumValues;
  static IctServiceUpdateDtoSeparateAuthorityDependenciesEnum valueOf(
    String name,
  ) => _$ictServiceUpdateDtoSeparateAuthorityDependenciesEnumValueOf(name);
}
