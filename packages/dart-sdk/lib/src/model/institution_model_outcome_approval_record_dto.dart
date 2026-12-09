//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_outcome_approval_record_dto.g.dart';

/// InstitutionModelOutcomeApprovalRecordDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [outcome]
/// * [scope]
/// * [status]
/// * [intentId]
/// * [intentDigest]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class InstitutionModelOutcomeApprovalRecordDto
    implements
        Built<
          InstitutionModelOutcomeApprovalRecordDto,
          InstitutionModelOutcomeApprovalRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'outcome')
  InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  registration,  research,  transcript,  exams,  tvet_competency,  };

  @BuiltValueField(wireName: r'scope')
  InstitutionModelOutcomeApprovalRecordDtoScopeEnum get scope;
  // enum scopeEnum {  outcome,  family,  };

  @BuiltValueField(wireName: r'status')
  InstitutionModelOutcomeApprovalRecordDtoStatusEnum get status;
  // enum statusEnum {  approved,  revoked,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  InstitutionModelOutcomeApprovalRecordDto._();

  factory InstitutionModelOutcomeApprovalRecordDto([
    void updates(InstitutionModelOutcomeApprovalRecordDtoBuilder b),
  ]) = _$InstitutionModelOutcomeApprovalRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelOutcomeApprovalRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelOutcomeApprovalRecordDto> get serializer =>
      _$InstitutionModelOutcomeApprovalRecordDtoSerializer();
}

class _$InstitutionModelOutcomeApprovalRecordDtoSerializer
    implements PrimitiveSerializer<InstitutionModelOutcomeApprovalRecordDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelOutcomeApprovalRecordDto,
    _$InstitutionModelOutcomeApprovalRecordDto,
  ];

  @override
  final String wireName = r'InstitutionModelOutcomeApprovalRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelOutcomeApprovalRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum,
      ),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(
        InstitutionModelOutcomeApprovalRecordDtoScopeEnum,
      ),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        InstitutionModelOutcomeApprovalRecordDtoStatusEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_digest';
    yield serializers.serialize(
      object.intentDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelOutcomeApprovalRecordDto object, {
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
    required InstitutionModelOutcomeApprovalRecordDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum,
                    ),
                  )
                  as InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelOutcomeApprovalRecordDtoScopeEnum,
                    ),
                  )
                  as InstitutionModelOutcomeApprovalRecordDtoScopeEnum;
          result.scope = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelOutcomeApprovalRecordDtoStatusEnum,
                    ),
                  )
                  as InstitutionModelOutcomeApprovalRecordDtoStatusEnum;
          result.status = valueDes;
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
        case r'intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentDigest = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelOutcomeApprovalRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelOutcomeApprovalRecordDtoBuilder();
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

class InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'registration')
  static const InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum
  registration =
      _$institutionModelOutcomeApprovalRecordDtoOutcomeEnum_registration;
  @BuiltValueEnumConst(wireName: r'research')
  static const InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum research =
      _$institutionModelOutcomeApprovalRecordDtoOutcomeEnum_research;
  @BuiltValueEnumConst(wireName: r'transcript')
  static const InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum transcript =
      _$institutionModelOutcomeApprovalRecordDtoOutcomeEnum_transcript;
  @BuiltValueEnumConst(wireName: r'exams')
  static const InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum exams =
      _$institutionModelOutcomeApprovalRecordDtoOutcomeEnum_exams;
  @BuiltValueEnumConst(wireName: r'tvet_competency')
  static const InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum
  tvetCompetency =
      _$institutionModelOutcomeApprovalRecordDtoOutcomeEnum_tvetCompetency;

  static Serializer<InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum>
  get serializer =>
      _$institutionModelOutcomeApprovalRecordDtoOutcomeEnumSerializer;

  const InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum>
  get values => _$institutionModelOutcomeApprovalRecordDtoOutcomeEnumValues;
  static InstitutionModelOutcomeApprovalRecordDtoOutcomeEnum valueOf(
    String name,
  ) => _$institutionModelOutcomeApprovalRecordDtoOutcomeEnumValueOf(name);
}

class InstitutionModelOutcomeApprovalRecordDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'outcome')
  static const InstitutionModelOutcomeApprovalRecordDtoScopeEnum outcome =
      _$institutionModelOutcomeApprovalRecordDtoScopeEnum_outcome;
  @BuiltValueEnumConst(wireName: r'family')
  static const InstitutionModelOutcomeApprovalRecordDtoScopeEnum family =
      _$institutionModelOutcomeApprovalRecordDtoScopeEnum_family;

  static Serializer<InstitutionModelOutcomeApprovalRecordDtoScopeEnum>
  get serializer =>
      _$institutionModelOutcomeApprovalRecordDtoScopeEnumSerializer;

  const InstitutionModelOutcomeApprovalRecordDtoScopeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelOutcomeApprovalRecordDtoScopeEnum>
  get values => _$institutionModelOutcomeApprovalRecordDtoScopeEnumValues;
  static InstitutionModelOutcomeApprovalRecordDtoScopeEnum valueOf(
    String name,
  ) => _$institutionModelOutcomeApprovalRecordDtoScopeEnumValueOf(name);
}

class InstitutionModelOutcomeApprovalRecordDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const InstitutionModelOutcomeApprovalRecordDtoStatusEnum approved =
      _$institutionModelOutcomeApprovalRecordDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const InstitutionModelOutcomeApprovalRecordDtoStatusEnum revoked =
      _$institutionModelOutcomeApprovalRecordDtoStatusEnum_revoked;

  static Serializer<InstitutionModelOutcomeApprovalRecordDtoStatusEnum>
  get serializer =>
      _$institutionModelOutcomeApprovalRecordDtoStatusEnumSerializer;

  const InstitutionModelOutcomeApprovalRecordDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelOutcomeApprovalRecordDtoStatusEnum>
  get values => _$institutionModelOutcomeApprovalRecordDtoStatusEnumValues;
  static InstitutionModelOutcomeApprovalRecordDtoStatusEnum valueOf(
    String name,
  ) => _$institutionModelOutcomeApprovalRecordDtoStatusEnumValueOf(name);
}
