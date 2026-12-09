//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'domain_persistence_provision_tenant_dto.g.dart';

/// DomainPersistenceProvisionTenantDto
///
/// Properties:
/// * [ownerContactEmail] - Work email of the bootstrap owner; receives the single-use invitation. Never a subject id.
/// * [countryCode] - ISO 3166-1 alpha-2 country code
/// * [institutionType] - Institution type
/// * [institutionName] - Institution display name (tenant and school name). Not in the spec DTO; required because tenants.name is NOT NULL (open question).
/// * [legalAck] - Legal acknowledgement; must be true
/// * [topology]
/// * [intentId]
@BuiltValue()
abstract class DomainPersistenceProvisionTenantDto
    implements
        Built<
          DomainPersistenceProvisionTenantDto,
          DomainPersistenceProvisionTenantDtoBuilder
        > {
  /// Work email of the bootstrap owner; receives the single-use invitation. Never a subject id.
  @BuiltValueField(wireName: r'owner_contact_email')
  String get ownerContactEmail;

  /// ISO 3166-1 alpha-2 country code
  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  /// Institution type
  @BuiltValueField(wireName: r'institution_type')
  String get institutionType;

  /// Institution display name (tenant and school name). Not in the spec DTO; required because tenants.name is NOT NULL (open question).
  @BuiltValueField(wireName: r'institution_name')
  String get institutionName;

  /// Legal acknowledgement; must be true
  @BuiltValueField(wireName: r'legal_ack')
  bool get legalAck;

  @BuiltValueField(wireName: r'topology')
  DomainPersistenceProvisionTenantDtoTopologyEnum get topology;
  // enum topologyEnum {  STANDALONE,  GROUP,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DomainPersistenceProvisionTenantDto._();

  factory DomainPersistenceProvisionTenantDto([
    void updates(DomainPersistenceProvisionTenantDtoBuilder b),
  ]) = _$DomainPersistenceProvisionTenantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DomainPersistenceProvisionTenantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DomainPersistenceProvisionTenantDto> get serializer =>
      _$DomainPersistenceProvisionTenantDtoSerializer();
}

class _$DomainPersistenceProvisionTenantDtoSerializer
    implements PrimitiveSerializer<DomainPersistenceProvisionTenantDto> {
  @override
  final Iterable<Type> types = const [
    DomainPersistenceProvisionTenantDto,
    _$DomainPersistenceProvisionTenantDto,
  ];

  @override
  final String wireName = r'DomainPersistenceProvisionTenantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DomainPersistenceProvisionTenantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'owner_contact_email';
    yield serializers.serialize(
      object.ownerContactEmail,
      specifiedType: const FullType(String),
    );
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(String),
    );
    yield r'institution_name';
    yield serializers.serialize(
      object.institutionName,
      specifiedType: const FullType(String),
    );
    yield r'legal_ack';
    yield serializers.serialize(
      object.legalAck,
      specifiedType: const FullType(bool),
    );
    yield r'topology';
    yield serializers.serialize(
      object.topology,
      specifiedType: const FullType(
        DomainPersistenceProvisionTenantDtoTopologyEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DomainPersistenceProvisionTenantDto object, {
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
    required DomainPersistenceProvisionTenantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'owner_contact_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ownerContactEmail = valueDes;
          break;
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        case r'institution_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.institutionType = valueDes;
          break;
        case r'institution_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.institutionName = valueDes;
          break;
        case r'legal_ack':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.legalAck = valueDes;
          break;
        case r'topology':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DomainPersistenceProvisionTenantDtoTopologyEnum,
                    ),
                  )
                  as DomainPersistenceProvisionTenantDtoTopologyEnum;
          result.topology = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DomainPersistenceProvisionTenantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DomainPersistenceProvisionTenantDtoBuilder();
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

class DomainPersistenceProvisionTenantDtoTopologyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'STANDALONE')
  static const DomainPersistenceProvisionTenantDtoTopologyEnum STANDALONE =
      _$domainPersistenceProvisionTenantDtoTopologyEnum_STANDALONE;
  @BuiltValueEnumConst(wireName: r'GROUP')
  static const DomainPersistenceProvisionTenantDtoTopologyEnum GROUP =
      _$domainPersistenceProvisionTenantDtoTopologyEnum_GROUP;

  static Serializer<DomainPersistenceProvisionTenantDtoTopologyEnum>
  get serializer => _$domainPersistenceProvisionTenantDtoTopologyEnumSerializer;

  const DomainPersistenceProvisionTenantDtoTopologyEnum._(String name)
    : super(name);

  static BuiltSet<DomainPersistenceProvisionTenantDtoTopologyEnum> get values =>
      _$domainPersistenceProvisionTenantDtoTopologyEnumValues;
  static DomainPersistenceProvisionTenantDtoTopologyEnum valueOf(String name) =>
      _$domainPersistenceProvisionTenantDtoTopologyEnumValueOf(name);
}
