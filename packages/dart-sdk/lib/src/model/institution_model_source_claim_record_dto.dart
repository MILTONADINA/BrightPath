//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_source_claim_record_dto.g.dart';

/// InstitutionModelSourceClaimRecordDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [claimId]
/// * [sourceClass]
/// * [sourceTrace]
/// * [requestedStatus]
/// * [matrixEvidenceRef]
/// * [intentId]
/// * [intentDigest]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class InstitutionModelSourceClaimRecordDto
    implements
        Built<
          InstitutionModelSourceClaimRecordDto,
          InstitutionModelSourceClaimRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'claim_id')
  String get claimId;

  @BuiltValueField(wireName: r'source_class')
  InstitutionModelSourceClaimRecordDtoSourceClassEnum get sourceClass;
  // enum sourceClassEnum {  sketch,  candidate,  normative,  example,  };

  @BuiltValueField(wireName: r'source_trace')
  BuiltList<String> get sourceTrace;

  @BuiltValueField(wireName: r'requested_status')
  InstitutionModelSourceClaimRecordDtoRequestedStatusEnum? get requestedStatus;
  // enum requestedStatusEnum {  implemented,  approved,  };

  @BuiltValueField(wireName: r'matrix_evidence_ref')
  String? get matrixEvidenceRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  InstitutionModelSourceClaimRecordDto._();

  factory InstitutionModelSourceClaimRecordDto([
    void updates(InstitutionModelSourceClaimRecordDtoBuilder b),
  ]) = _$InstitutionModelSourceClaimRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelSourceClaimRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelSourceClaimRecordDto> get serializer =>
      _$InstitutionModelSourceClaimRecordDtoSerializer();
}

class _$InstitutionModelSourceClaimRecordDtoSerializer
    implements PrimitiveSerializer<InstitutionModelSourceClaimRecordDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelSourceClaimRecordDto,
    _$InstitutionModelSourceClaimRecordDto,
  ];

  @override
  final String wireName = r'InstitutionModelSourceClaimRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelSourceClaimRecordDto object, {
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
    yield r'claim_id';
    yield serializers.serialize(
      object.claimId,
      specifiedType: const FullType(String),
    );
    yield r'source_class';
    yield serializers.serialize(
      object.sourceClass,
      specifiedType: const FullType(
        InstitutionModelSourceClaimRecordDtoSourceClassEnum,
      ),
    );
    yield r'source_trace';
    yield serializers.serialize(
      object.sourceTrace,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'requested_status';
    yield object.requestedStatus == null
        ? null
        : serializers.serialize(
            object.requestedStatus,
            specifiedType: const FullType.nullable(
              InstitutionModelSourceClaimRecordDtoRequestedStatusEnum,
            ),
          );
    yield r'matrix_evidence_ref';
    yield object.matrixEvidenceRef == null
        ? null
        : serializers.serialize(
            object.matrixEvidenceRef,
            specifiedType: const FullType.nullable(String),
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
    InstitutionModelSourceClaimRecordDto object, {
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
    required InstitutionModelSourceClaimRecordDtoBuilder result,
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
        case r'claim_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.claimId = valueDes;
          break;
        case r'source_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelSourceClaimRecordDtoSourceClassEnum,
                    ),
                  )
                  as InstitutionModelSourceClaimRecordDtoSourceClassEnum;
          result.sourceClass = valueDes;
          break;
        case r'source_trace':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.sourceTrace.replace(valueDes);
          break;
        case r'requested_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionModelSourceClaimRecordDtoRequestedStatusEnum,
                    ),
                  )
                  as InstitutionModelSourceClaimRecordDtoRequestedStatusEnum?;
          if (valueDes == null) continue;
          result.requestedStatus = valueDes;
          break;
        case r'matrix_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.matrixEvidenceRef = valueDes;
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
  InstitutionModelSourceClaimRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelSourceClaimRecordDtoBuilder();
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

class InstitutionModelSourceClaimRecordDtoSourceClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sketch')
  static const InstitutionModelSourceClaimRecordDtoSourceClassEnum sketch =
      _$institutionModelSourceClaimRecordDtoSourceClassEnum_sketch;
  @BuiltValueEnumConst(wireName: r'candidate')
  static const InstitutionModelSourceClaimRecordDtoSourceClassEnum candidate =
      _$institutionModelSourceClaimRecordDtoSourceClassEnum_candidate;
  @BuiltValueEnumConst(wireName: r'normative')
  static const InstitutionModelSourceClaimRecordDtoSourceClassEnum normative =
      _$institutionModelSourceClaimRecordDtoSourceClassEnum_normative;
  @BuiltValueEnumConst(wireName: r'example')
  static const InstitutionModelSourceClaimRecordDtoSourceClassEnum example =
      _$institutionModelSourceClaimRecordDtoSourceClassEnum_example;

  static Serializer<InstitutionModelSourceClaimRecordDtoSourceClassEnum>
  get serializer =>
      _$institutionModelSourceClaimRecordDtoSourceClassEnumSerializer;

  const InstitutionModelSourceClaimRecordDtoSourceClassEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelSourceClaimRecordDtoSourceClassEnum>
  get values => _$institutionModelSourceClaimRecordDtoSourceClassEnumValues;
  static InstitutionModelSourceClaimRecordDtoSourceClassEnum valueOf(
    String name,
  ) => _$institutionModelSourceClaimRecordDtoSourceClassEnumValueOf(name);
}

class InstitutionModelSourceClaimRecordDtoRequestedStatusEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'implemented')
  static const InstitutionModelSourceClaimRecordDtoRequestedStatusEnum
  implemented =
      _$institutionModelSourceClaimRecordDtoRequestedStatusEnum_implemented;
  @BuiltValueEnumConst(wireName: r'approved')
  static const InstitutionModelSourceClaimRecordDtoRequestedStatusEnum
  approved = _$institutionModelSourceClaimRecordDtoRequestedStatusEnum_approved;

  static Serializer<InstitutionModelSourceClaimRecordDtoRequestedStatusEnum>
  get serializer =>
      _$institutionModelSourceClaimRecordDtoRequestedStatusEnumSerializer;

  const InstitutionModelSourceClaimRecordDtoRequestedStatusEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelSourceClaimRecordDtoRequestedStatusEnum>
  get values => _$institutionModelSourceClaimRecordDtoRequestedStatusEnumValues;
  static InstitutionModelSourceClaimRecordDtoRequestedStatusEnum valueOf(
    String name,
  ) => _$institutionModelSourceClaimRecordDtoRequestedStatusEnumValueOf(name);
}
