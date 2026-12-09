//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_outcome_declaration_dto.g.dart';

/// WorkflowOutcomeDeclarationDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same evaluation
/// * [organizationId] - School the evaluation is filed under; defaults to the caller single authorized school
/// * [declarationId]
/// * [owningRequirementId] - The approved atomic row the declaration claims to be bound to
/// * [actors]
/// * [thresholds]
/// * [providers]
/// * [sanctions]
/// * [schedules]
@BuiltValue()
abstract class WorkflowOutcomeDeclarationDto
    implements
        Built<
          WorkflowOutcomeDeclarationDto,
          WorkflowOutcomeDeclarationDtoBuilder
        > {
  /// Client intent; a replay returns the same evaluation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School the evaluation is filed under; defaults to the caller single authorized school
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'declaration_id')
  String get declarationId;

  /// The approved atomic row the declaration claims to be bound to
  @BuiltValueField(wireName: r'owning_requirement_id')
  String? get owningRequirementId;

  @BuiltValueField(wireName: r'actors')
  BuiltList<String> get actors;

  @BuiltValueField(wireName: r'thresholds')
  BuiltList<String> get thresholds;

  @BuiltValueField(wireName: r'providers')
  BuiltList<String> get providers;

  @BuiltValueField(wireName: r'sanctions')
  BuiltList<String> get sanctions;

  @BuiltValueField(wireName: r'schedules')
  BuiltList<String> get schedules;

  WorkflowOutcomeDeclarationDto._();

  factory WorkflowOutcomeDeclarationDto([
    void updates(WorkflowOutcomeDeclarationDtoBuilder b),
  ]) = _$WorkflowOutcomeDeclarationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowOutcomeDeclarationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowOutcomeDeclarationDto> get serializer =>
      _$WorkflowOutcomeDeclarationDtoSerializer();
}

class _$WorkflowOutcomeDeclarationDtoSerializer
    implements PrimitiveSerializer<WorkflowOutcomeDeclarationDto> {
  @override
  final Iterable<Type> types = const [
    WorkflowOutcomeDeclarationDto,
    _$WorkflowOutcomeDeclarationDto,
  ];

  @override
  final String wireName = r'WorkflowOutcomeDeclarationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowOutcomeDeclarationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'declaration_id';
    yield serializers.serialize(
      object.declarationId,
      specifiedType: const FullType(String),
    );
    if (object.owningRequirementId != null) {
      yield r'owning_requirement_id';
      yield serializers.serialize(
        object.owningRequirementId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'actors';
    yield serializers.serialize(
      object.actors,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'thresholds';
    yield serializers.serialize(
      object.thresholds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'providers';
    yield serializers.serialize(
      object.providers,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'sanctions';
    yield serializers.serialize(
      object.sanctions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'schedules';
    yield serializers.serialize(
      object.schedules,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkflowOutcomeDeclarationDto object, {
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
    required WorkflowOutcomeDeclarationDtoBuilder result,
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
        case r'declaration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.declarationId = valueDes;
          break;
        case r'owning_requirement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.owningRequirementId = valueDes;
          break;
        case r'actors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.actors.replace(valueDes);
          break;
        case r'thresholds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.thresholds.replace(valueDes);
          break;
        case r'providers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.providers.replace(valueDes);
          break;
        case r'sanctions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.sanctions.replace(valueDes);
          break;
        case r'schedules':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.schedules.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkflowOutcomeDeclarationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowOutcomeDeclarationDtoBuilder();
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
