//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/owner_plan_definition_summary_dto.dart';
import 'package:brightpath_api/src/model/owner_plan_tenant_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_plan_instance_dto.g.dart';

/// OwnerPlanInstanceDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [planDefinitionId]
/// * [status]
/// * [startedAt]
/// * [expiresAt]
/// * [billingCycle]
/// * [nextBillingDate]
/// * [createdAt]
/// * [updatedAt]
/// * [tenant]
/// * [planDefinition]
@BuiltValue()
abstract class OwnerPlanInstanceDto
    implements Built<OwnerPlanInstanceDto, OwnerPlanInstanceDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'plan_definition_id')
  String? get planDefinitionId;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'started_at')
  DateTime? get startedAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'billing_cycle')
  String? get billingCycle;

  @BuiltValueField(wireName: r'next_billing_date')
  Date? get nextBillingDate;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  @BuiltValueField(wireName: r'tenant')
  OwnerPlanTenantDto? get tenant;

  @BuiltValueField(wireName: r'plan_definition')
  OwnerPlanDefinitionSummaryDto? get planDefinition;

  OwnerPlanInstanceDto._();

  factory OwnerPlanInstanceDto([void updates(OwnerPlanInstanceDtoBuilder b)]) =
      _$OwnerPlanInstanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerPlanInstanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerPlanInstanceDto> get serializer =>
      _$OwnerPlanInstanceDtoSerializer();
}

class _$OwnerPlanInstanceDtoSerializer
    implements PrimitiveSerializer<OwnerPlanInstanceDto> {
  @override
  final Iterable<Type> types = const [
    OwnerPlanInstanceDto,
    _$OwnerPlanInstanceDto,
  ];

  @override
  final String wireName = r'OwnerPlanInstanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerPlanInstanceDto object, {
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
    yield r'plan_definition_id';
    yield object.planDefinitionId == null
        ? null
        : serializers.serialize(
            object.planDefinitionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'started_at';
    yield object.startedAt == null
        ? null
        : serializers.serialize(
            object.startedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'billing_cycle';
    yield object.billingCycle == null
        ? null
        : serializers.serialize(
            object.billingCycle,
            specifiedType: const FullType.nullable(String),
          );
    yield r'next_billing_date';
    yield object.nextBillingDate == null
        ? null
        : serializers.serialize(
            object.nextBillingDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'tenant';
    yield object.tenant == null
        ? null
        : serializers.serialize(
            object.tenant,
            specifiedType: const FullType.nullable(OwnerPlanTenantDto),
          );
    yield r'plan_definition';
    yield object.planDefinition == null
        ? null
        : serializers.serialize(
            object.planDefinition,
            specifiedType: const FullType.nullable(
              OwnerPlanDefinitionSummaryDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerPlanInstanceDto object, {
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
    required OwnerPlanInstanceDtoBuilder result,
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
        case r'plan_definition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.planDefinitionId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'started_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startedAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'billing_cycle':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.billingCycle = valueDes;
          break;
        case r'next_billing_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.nextBillingDate = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        case r'tenant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(OwnerPlanTenantDto),
                  )
                  as OwnerPlanTenantDto?;
          if (valueDes == null) continue;
          result.tenant.replace(valueDes);
          break;
        case r'plan_definition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      OwnerPlanDefinitionSummaryDto,
                    ),
                  )
                  as OwnerPlanDefinitionSummaryDto?;
          if (valueDes == null) continue;
          result.planDefinition.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnerPlanInstanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerPlanInstanceDtoBuilder();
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
