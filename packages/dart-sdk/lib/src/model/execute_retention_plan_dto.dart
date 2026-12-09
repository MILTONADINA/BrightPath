//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/retention_step_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'execute_retention_plan_dto.g.dart';

/// ExecuteRetentionPlanDto
///
/// Properties:
/// * [intentId] - Client-generated intent id
/// * [organizationId] - School (organization) the plan runs for
/// * [reviewedBy] - User who reviewed the plan
/// * [legalBasisRef] - Cited legal basis of the plan
/// * [refuseIfHeld] - Refuse the whole run when a purge hits a legal hold (default: report the held copy as an exception)
/// * [steps]
@BuiltValue()
abstract class ExecuteRetentionPlanDto
    implements Built<ExecuteRetentionPlanDto, ExecuteRetentionPlanDtoBuilder> {
  /// Client-generated intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School (organization) the plan runs for
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// User who reviewed the plan
  @BuiltValueField(wireName: r'reviewed_by')
  String get reviewedBy;

  /// Cited legal basis of the plan
  @BuiltValueField(wireName: r'legal_basis_ref')
  String get legalBasisRef;

  /// Refuse the whole run when a purge hits a legal hold (default: report the held copy as an exception)
  @BuiltValueField(wireName: r'refuse_if_held')
  bool? get refuseIfHeld;

  @BuiltValueField(wireName: r'steps')
  BuiltList<RetentionStepDto> get steps;

  ExecuteRetentionPlanDto._();

  factory ExecuteRetentionPlanDto([
    void updates(ExecuteRetentionPlanDtoBuilder b),
  ]) = _$ExecuteRetentionPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExecuteRetentionPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExecuteRetentionPlanDto> get serializer =>
      _$ExecuteRetentionPlanDtoSerializer();
}

class _$ExecuteRetentionPlanDtoSerializer
    implements PrimitiveSerializer<ExecuteRetentionPlanDto> {
  @override
  final Iterable<Type> types = const [
    ExecuteRetentionPlanDto,
    _$ExecuteRetentionPlanDto,
  ];

  @override
  final String wireName = r'ExecuteRetentionPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExecuteRetentionPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'reviewed_by';
    yield serializers.serialize(
      object.reviewedBy,
      specifiedType: const FullType(String),
    );
    yield r'legal_basis_ref';
    yield serializers.serialize(
      object.legalBasisRef,
      specifiedType: const FullType(String),
    );
    if (object.refuseIfHeld != null) {
      yield r'refuse_if_held';
      yield serializers.serialize(
        object.refuseIfHeld,
        specifiedType: const FullType(bool),
      );
    }
    yield r'steps';
    yield serializers.serialize(
      object.steps,
      specifiedType: const FullType(BuiltList, [FullType(RetentionStepDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExecuteRetentionPlanDto object, {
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
    required ExecuteRetentionPlanDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'reviewed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewedBy = valueDes;
          break;
        case r'legal_basis_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.legalBasisRef = valueDes;
          break;
        case r'refuse_if_held':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.refuseIfHeld = valueDes;
          break;
        case r'steps':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RetentionStepDto),
                    ]),
                  )
                  as BuiltList<RetentionStepDto>;
          result.steps.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExecuteRetentionPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExecuteRetentionPlanDtoBuilder();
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
