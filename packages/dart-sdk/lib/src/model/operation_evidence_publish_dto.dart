//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'operation_evidence_publish_dto.g.dart';

/// OperationEvidencePublishDto
///
/// Properties:
/// * [id] - Client id; the intent_id
/// * [operationId]
/// * [linkKind]
/// * [evidenceKind]
/// * [declaredEvidenceKinds]
/// * [reference]
/// * [artifactDigest]
/// * [producerId]
/// * [supersedesId]
/// * [reasonReference]
/// * [provenanceReference]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class OperationEvidencePublishDto
    implements
        Built<OperationEvidencePublishDto, OperationEvidencePublishDtoBuilder> {
  /// Client id; the intent_id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  @BuiltValueField(wireName: r'link_kind')
  OperationEvidencePublishDtoLinkKindEnum get linkKind;
  // enum linkKindEnum {  requirement,  acceptance,  decision,  implementation,  evidence,  signal,  recovery,  };

  @BuiltValueField(wireName: r'evidence_kind')
  OperationEvidencePublishDtoEvidenceKindEnum? get evidenceKind;
  // enum evidenceKindEnum {  contract_test,  dto_test,  authorization_mutation,  tenant_mutation,  idempotency,  concurrency,  client_generation,  production_build,  smoke,  };

  @BuiltValueField(wireName: r'declared_evidence_kinds')
  BuiltList<OperationEvidencePublishDtoDeclaredEvidenceKindsEnum>
      get declaredEvidenceKinds;
  // enum declaredEvidenceKindsEnum {  contract_test,  dto_test,  authorization_mutation,  tenant_mutation,  idempotency,  concurrency,  client_generation,  production_build,  smoke,  };

  @BuiltValueField(wireName: r'reference')
  String get reference;

  @BuiltValueField(wireName: r'artifact_digest')
  String get artifactDigest;

  @BuiltValueField(wireName: r'producer_id')
  String get producerId;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'reason_reference')
  String get reasonReference;

  @BuiltValueField(wireName: r'provenance_reference')
  String get provenanceReference;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  OperationEvidencePublishDto._();

  factory OperationEvidencePublishDto(
          [void updates(OperationEvidencePublishDtoBuilder b)]) =
      _$OperationEvidencePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OperationEvidencePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OperationEvidencePublishDto> get serializer =>
      _$OperationEvidencePublishDtoSerializer();
}

class _$OperationEvidencePublishDtoSerializer
    implements PrimitiveSerializer<OperationEvidencePublishDto> {
  @override
  final Iterable<Type> types = const [
    OperationEvidencePublishDto,
    _$OperationEvidencePublishDto
  ];

  @override
  final String wireName = r'OperationEvidencePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OperationEvidencePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'link_kind';
    yield serializers.serialize(
      object.linkKind,
      specifiedType: const FullType(OperationEvidencePublishDtoLinkKindEnum),
    );
    if (object.evidenceKind != null) {
      yield r'evidence_kind';
      yield serializers.serialize(
        object.evidenceKind,
        specifiedType:
            const FullType(OperationEvidencePublishDtoEvidenceKindEnum),
      );
    }
    yield r'declared_evidence_kinds';
    yield serializers.serialize(
      object.declaredEvidenceKinds,
      specifiedType: const FullType(BuiltList,
          [FullType(OperationEvidencePublishDtoDeclaredEvidenceKindsEnum)]),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
    yield r'artifact_digest';
    yield serializers.serialize(
      object.artifactDigest,
      specifiedType: const FullType(String),
    );
    yield r'producer_id';
    yield serializers.serialize(
      object.producerId,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason_reference';
    yield serializers.serialize(
      object.reasonReference,
      specifiedType: const FullType(String),
    );
    yield r'provenance_reference';
    yield serializers.serialize(
      object.provenanceReference,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OperationEvidencePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required OperationEvidencePublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'operation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.operationId = valueDes;
          break;
        case r'link_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(OperationEvidencePublishDtoLinkKindEnum),
          ) as OperationEvidencePublishDtoLinkKindEnum;
          result.linkKind = valueDes;
          break;
        case r'evidence_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(OperationEvidencePublishDtoEvidenceKindEnum),
          ) as OperationEvidencePublishDtoEvidenceKindEnum;
          result.evidenceKind = valueDes;
          break;
        case r'declared_evidence_kinds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(OperationEvidencePublishDtoDeclaredEvidenceKindsEnum)
            ]),
          ) as BuiltList<OperationEvidencePublishDtoDeclaredEvidenceKindsEnum>;
          result.declaredEvidenceKinds.replace(valueDes);
          break;
        case r'reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reference = valueDes;
          break;
        case r'artifact_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.artifactDigest = valueDes;
          break;
        case r'producer_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.producerId = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesId = valueDes;
          break;
        case r'reason_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonReference = valueDes;
          break;
        case r'provenance_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceReference = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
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
  OperationEvidencePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OperationEvidencePublishDtoBuilder();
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

class OperationEvidencePublishDtoLinkKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requirement')
  static const OperationEvidencePublishDtoLinkKindEnum requirement =
      _$operationEvidencePublishDtoLinkKindEnum_requirement;
  @BuiltValueEnumConst(wireName: r'acceptance')
  static const OperationEvidencePublishDtoLinkKindEnum acceptance =
      _$operationEvidencePublishDtoLinkKindEnum_acceptance;
  @BuiltValueEnumConst(wireName: r'decision')
  static const OperationEvidencePublishDtoLinkKindEnum decision =
      _$operationEvidencePublishDtoLinkKindEnum_decision;
  @BuiltValueEnumConst(wireName: r'implementation')
  static const OperationEvidencePublishDtoLinkKindEnum implementation =
      _$operationEvidencePublishDtoLinkKindEnum_implementation;
  @BuiltValueEnumConst(wireName: r'evidence')
  static const OperationEvidencePublishDtoLinkKindEnum evidence =
      _$operationEvidencePublishDtoLinkKindEnum_evidence;
  @BuiltValueEnumConst(wireName: r'signal')
  static const OperationEvidencePublishDtoLinkKindEnum signal =
      _$operationEvidencePublishDtoLinkKindEnum_signal;
  @BuiltValueEnumConst(wireName: r'recovery')
  static const OperationEvidencePublishDtoLinkKindEnum recovery =
      _$operationEvidencePublishDtoLinkKindEnum_recovery;

  static Serializer<OperationEvidencePublishDtoLinkKindEnum> get serializer =>
      _$operationEvidencePublishDtoLinkKindEnumSerializer;

  const OperationEvidencePublishDtoLinkKindEnum._(String name) : super(name);

  static BuiltSet<OperationEvidencePublishDtoLinkKindEnum> get values =>
      _$operationEvidencePublishDtoLinkKindEnumValues;
  static OperationEvidencePublishDtoLinkKindEnum valueOf(String name) =>
      _$operationEvidencePublishDtoLinkKindEnumValueOf(name);
}

class OperationEvidencePublishDtoEvidenceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'contract_test')
  static const OperationEvidencePublishDtoEvidenceKindEnum contractTest =
      _$operationEvidencePublishDtoEvidenceKindEnum_contractTest;
  @BuiltValueEnumConst(wireName: r'dto_test')
  static const OperationEvidencePublishDtoEvidenceKindEnum dtoTest =
      _$operationEvidencePublishDtoEvidenceKindEnum_dtoTest;
  @BuiltValueEnumConst(wireName: r'authorization_mutation')
  static const OperationEvidencePublishDtoEvidenceKindEnum
      authorizationMutation =
      _$operationEvidencePublishDtoEvidenceKindEnum_authorizationMutation;
  @BuiltValueEnumConst(wireName: r'tenant_mutation')
  static const OperationEvidencePublishDtoEvidenceKindEnum tenantMutation =
      _$operationEvidencePublishDtoEvidenceKindEnum_tenantMutation;
  @BuiltValueEnumConst(wireName: r'idempotency')
  static const OperationEvidencePublishDtoEvidenceKindEnum idempotency =
      _$operationEvidencePublishDtoEvidenceKindEnum_idempotency;
  @BuiltValueEnumConst(wireName: r'concurrency')
  static const OperationEvidencePublishDtoEvidenceKindEnum concurrency =
      _$operationEvidencePublishDtoEvidenceKindEnum_concurrency;
  @BuiltValueEnumConst(wireName: r'client_generation')
  static const OperationEvidencePublishDtoEvidenceKindEnum clientGeneration =
      _$operationEvidencePublishDtoEvidenceKindEnum_clientGeneration;
  @BuiltValueEnumConst(wireName: r'production_build')
  static const OperationEvidencePublishDtoEvidenceKindEnum productionBuild =
      _$operationEvidencePublishDtoEvidenceKindEnum_productionBuild;
  @BuiltValueEnumConst(wireName: r'smoke')
  static const OperationEvidencePublishDtoEvidenceKindEnum smoke =
      _$operationEvidencePublishDtoEvidenceKindEnum_smoke;

  static Serializer<OperationEvidencePublishDtoEvidenceKindEnum>
      get serializer => _$operationEvidencePublishDtoEvidenceKindEnumSerializer;

  const OperationEvidencePublishDtoEvidenceKindEnum._(String name)
      : super(name);

  static BuiltSet<OperationEvidencePublishDtoEvidenceKindEnum> get values =>
      _$operationEvidencePublishDtoEvidenceKindEnumValues;
  static OperationEvidencePublishDtoEvidenceKindEnum valueOf(String name) =>
      _$operationEvidencePublishDtoEvidenceKindEnumValueOf(name);
}

class OperationEvidencePublishDtoDeclaredEvidenceKindsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'contract_test')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum
      contractTest =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_contractTest;
  @BuiltValueEnumConst(wireName: r'dto_test')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum dtoTest =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_dtoTest;
  @BuiltValueEnumConst(wireName: r'authorization_mutation')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum
      authorizationMutation =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_authorizationMutation;
  @BuiltValueEnumConst(wireName: r'tenant_mutation')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum
      tenantMutation =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_tenantMutation;
  @BuiltValueEnumConst(wireName: r'idempotency')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum
      idempotency =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_idempotency;
  @BuiltValueEnumConst(wireName: r'concurrency')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum
      concurrency =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_concurrency;
  @BuiltValueEnumConst(wireName: r'client_generation')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum
      clientGeneration =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_clientGeneration;
  @BuiltValueEnumConst(wireName: r'production_build')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum
      productionBuild =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_productionBuild;
  @BuiltValueEnumConst(wireName: r'smoke')
  static const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum smoke =
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnum_smoke;

  static Serializer<OperationEvidencePublishDtoDeclaredEvidenceKindsEnum>
      get serializer =>
          _$operationEvidencePublishDtoDeclaredEvidenceKindsEnumSerializer;

  const OperationEvidencePublishDtoDeclaredEvidenceKindsEnum._(String name)
      : super(name);

  static BuiltSet<OperationEvidencePublishDtoDeclaredEvidenceKindsEnum>
      get values =>
          _$operationEvidencePublishDtoDeclaredEvidenceKindsEnumValues;
  static OperationEvidencePublishDtoDeclaredEvidenceKindsEnum valueOf(
          String name) =>
      _$operationEvidencePublishDtoDeclaredEvidenceKindsEnumValueOf(name);
}
