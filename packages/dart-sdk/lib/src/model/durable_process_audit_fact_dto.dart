//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_audit_fact_dto.g.dart';

/// DurableProcessAuditFactDto
///
/// Properties:
/// * [auditEventId]
/// * [tenantId]
/// * [organizationId]
/// * [sequence] - Per-tenant chain sequence (decimal string)
/// * [factClass]
/// * [catalogueOperationId]
/// * [intentId]
/// * [outcomeVersion]
/// * [principalType]
/// * [principalId]
/// * [decision]
/// * [reasonCategory]
/// * [purpose]
/// * [policyVersion]
/// * [targetRef]
/// * [correctsId]
/// * [occurredAt]
@BuiltValue()
abstract class DurableProcessAuditFactDto
    implements
        Built<DurableProcessAuditFactDto, DurableProcessAuditFactDtoBuilder> {
  @BuiltValueField(wireName: r'audit_event_id')
  String get auditEventId;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Per-tenant chain sequence (decimal string)
  @BuiltValueField(wireName: r'sequence')
  String get sequence;

  @BuiltValueField(wireName: r'fact_class')
  String get factClass;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  @BuiltValueField(wireName: r'outcome_version')
  int get outcomeVersion;

  @BuiltValueField(wireName: r'principal_type')
  String get principalType;

  @BuiltValueField(wireName: r'principal_id')
  String? get principalId;

  @BuiltValueField(wireName: r'decision')
  DurableProcessAuditFactDtoDecisionEnum get decision;
  // enum decisionEnum {  ALLOWED,  DENIED,  };

  @BuiltValueField(wireName: r'reason_category')
  String get reasonCategory;

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'policy_version')
  String? get policyVersion;

  @BuiltValueField(wireName: r'target_ref')
  String? get targetRef;

  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  DurableProcessAuditFactDto._();

  factory DurableProcessAuditFactDto([
    void updates(DurableProcessAuditFactDtoBuilder b),
  ]) = _$DurableProcessAuditFactDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAuditFactDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAuditFactDto> get serializer =>
      _$DurableProcessAuditFactDtoSerializer();
}

class _$DurableProcessAuditFactDtoSerializer
    implements PrimitiveSerializer<DurableProcessAuditFactDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAuditFactDto,
    _$DurableProcessAuditFactDto,
  ];

  @override
  final String wireName = r'DurableProcessAuditFactDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAuditFactDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'audit_event_id';
    yield serializers.serialize(
      object.auditEventId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(String),
    );
    yield r'fact_class';
    yield serializers.serialize(
      object.factClass,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield object.intentId == null
        ? null
        : serializers.serialize(
            object.intentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'outcome_version';
    yield serializers.serialize(
      object.outcomeVersion,
      specifiedType: const FullType(int),
    );
    yield r'principal_type';
    yield serializers.serialize(
      object.principalType,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield object.principalId == null
        ? null
        : serializers.serialize(
            object.principalId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(DurableProcessAuditFactDtoDecisionEnum),
    );
    yield r'reason_category';
    yield serializers.serialize(
      object.reasonCategory,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield object.purpose == null
        ? null
        : serializers.serialize(
            object.purpose,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'target_ref';
    yield object.targetRef == null
        ? null
        : serializers.serialize(
            object.targetRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'corrects_id';
    yield object.correctsId == null
        ? null
        : serializers.serialize(
            object.correctsId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessAuditFactDto object, {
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
    required DurableProcessAuditFactDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'audit_event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.auditEventId = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'sequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sequence = valueDes;
          break;
        case r'fact_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factClass = valueDes;
          break;
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.intentId = valueDes;
          break;
        case r'outcome_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.outcomeVersion = valueDes;
          break;
        case r'principal_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalType = valueDes;
          break;
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.principalId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessAuditFactDtoDecisionEnum,
                    ),
                  )
                  as DurableProcessAuditFactDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reason_category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCategory = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.purpose = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'target_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.targetRef = valueDes;
          break;
        case r'corrects_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsId = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessAuditFactDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAuditFactDtoBuilder();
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

class DurableProcessAuditFactDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ALLOWED')
  static const DurableProcessAuditFactDtoDecisionEnum ALLOWED =
      _$durableProcessAuditFactDtoDecisionEnum_ALLOWED;
  @BuiltValueEnumConst(wireName: r'DENIED')
  static const DurableProcessAuditFactDtoDecisionEnum DENIED =
      _$durableProcessAuditFactDtoDecisionEnum_DENIED;

  static Serializer<DurableProcessAuditFactDtoDecisionEnum> get serializer =>
      _$durableProcessAuditFactDtoDecisionEnumSerializer;

  const DurableProcessAuditFactDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<DurableProcessAuditFactDtoDecisionEnum> get values =>
      _$durableProcessAuditFactDtoDecisionEnumValues;
  static DurableProcessAuditFactDtoDecisionEnum valueOf(String name) =>
      _$durableProcessAuditFactDtoDecisionEnumValueOf(name);
}
