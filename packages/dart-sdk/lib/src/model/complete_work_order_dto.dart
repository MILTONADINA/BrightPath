//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/maintenance_completion_findings_dto.dart';
import 'package:brightpath_api/src/model/completion_cost_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'complete_work_order_dto.g.dart';

/// CompleteWorkOrderDto
///
/// Properties:
/// * [intentId] - Stable operation id (idempotency)
/// * [workOrderVersion] - Work-order version completed against
/// * [performerRef] - Authorized performer (profile id)
/// * [performedAt] - Instant of the work
/// * [findings] - Parts and meter findings
/// * [findingsDetail] - Structured parts and meter findings, each with its unit
/// * [cost]
/// * [financeRef] - Finance reference
/// * [inspectionRef] - Inspection reference
/// * [inspectionAccepted] - Whether the independent inspector accepted the work
/// * [nextDueRule] - Next-due rule
@BuiltValue()
abstract class CompleteWorkOrderDto
    implements Built<CompleteWorkOrderDto, CompleteWorkOrderDtoBuilder> {
  /// Stable operation id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Work-order version completed against
  @BuiltValueField(wireName: r'workOrderVersion')
  num get workOrderVersion;

  /// Authorized performer (profile id)
  @BuiltValueField(wireName: r'performerRef')
  String get performerRef;

  /// Instant of the work
  @BuiltValueField(wireName: r'performedAt')
  String get performedAt;

  /// Parts and meter findings
  @BuiltValueField(wireName: r'findings')
  String? get findings;

  /// Structured parts and meter findings, each with its unit
  @BuiltValueField(wireName: r'findingsDetail')
  MaintenanceCompletionFindingsDto? get findingsDetail;

  @BuiltValueField(wireName: r'cost')
  CompletionCostDto get cost;

  /// Finance reference
  @BuiltValueField(wireName: r'financeRef')
  String get financeRef;

  /// Inspection reference
  @BuiltValueField(wireName: r'inspectionRef')
  String get inspectionRef;

  /// Whether the independent inspector accepted the work
  @BuiltValueField(wireName: r'inspectionAccepted')
  bool get inspectionAccepted;

  /// Next-due rule
  @BuiltValueField(wireName: r'nextDueRule')
  String get nextDueRule;

  CompleteWorkOrderDto._();

  factory CompleteWorkOrderDto([void updates(CompleteWorkOrderDtoBuilder b)]) =
      _$CompleteWorkOrderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompleteWorkOrderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompleteWorkOrderDto> get serializer =>
      _$CompleteWorkOrderDtoSerializer();
}

class _$CompleteWorkOrderDtoSerializer
    implements PrimitiveSerializer<CompleteWorkOrderDto> {
  @override
  final Iterable<Type> types = const [
    CompleteWorkOrderDto,
    _$CompleteWorkOrderDto,
  ];

  @override
  final String wireName = r'CompleteWorkOrderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompleteWorkOrderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'workOrderVersion';
    yield serializers.serialize(
      object.workOrderVersion,
      specifiedType: const FullType(num),
    );
    yield r'performerRef';
    yield serializers.serialize(
      object.performerRef,
      specifiedType: const FullType(String),
    );
    yield r'performedAt';
    yield serializers.serialize(
      object.performedAt,
      specifiedType: const FullType(String),
    );
    if (object.findings != null) {
      yield r'findings';
      yield serializers.serialize(
        object.findings,
        specifiedType: const FullType(String),
      );
    }
    if (object.findingsDetail != null) {
      yield r'findingsDetail';
      yield serializers.serialize(
        object.findingsDetail,
        specifiedType: const FullType.nullable(
          MaintenanceCompletionFindingsDto,
        ),
      );
    }
    yield r'cost';
    yield serializers.serialize(
      object.cost,
      specifiedType: const FullType(CompletionCostDto),
    );
    yield r'financeRef';
    yield serializers.serialize(
      object.financeRef,
      specifiedType: const FullType(String),
    );
    yield r'inspectionRef';
    yield serializers.serialize(
      object.inspectionRef,
      specifiedType: const FullType(String),
    );
    yield r'inspectionAccepted';
    yield serializers.serialize(
      object.inspectionAccepted,
      specifiedType: const FullType(bool),
    );
    yield r'nextDueRule';
    yield serializers.serialize(
      object.nextDueRule,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CompleteWorkOrderDto object, {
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
    required CompleteWorkOrderDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'workOrderVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.workOrderVersion = valueDes;
          break;
        case r'performerRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.performerRef = valueDes;
          break;
        case r'performedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.performedAt = valueDes;
          break;
        case r'findings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.findings = valueDes;
          break;
        case r'findingsDetail':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      MaintenanceCompletionFindingsDto,
                    ),
                  )
                  as MaintenanceCompletionFindingsDto?;
          if (valueDes == null) continue;
          result.findingsDetail.replace(valueDes);
          break;
        case r'cost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CompletionCostDto),
                  )
                  as CompletionCostDto;
          result.cost.replace(valueDes);
          break;
        case r'financeRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.financeRef = valueDes;
          break;
        case r'inspectionRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inspectionRef = valueDes;
          break;
        case r'inspectionAccepted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.inspectionAccepted = valueDes;
          break;
        case r'nextDueRule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nextDueRule = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CompleteWorkOrderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompleteWorkOrderDtoBuilder();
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
