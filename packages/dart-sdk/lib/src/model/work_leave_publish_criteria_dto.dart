//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/work_leave_criterion_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_publish_criteria_dto.g.dart';

/// WorkLeavePublishCriteriaDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [purpose] - Purpose the criteria are limited to
/// * [criteria]
/// * [permittedSources] - Source kinds an assessment may cite
@BuiltValue()
abstract class WorkLeavePublishCriteriaDto
    implements
        Built<WorkLeavePublishCriteriaDto, WorkLeavePublishCriteriaDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Purpose the criteria are limited to
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'criteria')
  BuiltList<WorkLeaveCriterionDto> get criteria;

  /// Source kinds an assessment may cite
  @BuiltValueField(wireName: r'permitted_sources')
  BuiltList<String> get permittedSources;

  WorkLeavePublishCriteriaDto._();

  factory WorkLeavePublishCriteriaDto([
    void updates(WorkLeavePublishCriteriaDtoBuilder b),
  ]) = _$WorkLeavePublishCriteriaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeavePublishCriteriaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeavePublishCriteriaDto> get serializer =>
      _$WorkLeavePublishCriteriaDtoSerializer();
}

class _$WorkLeavePublishCriteriaDtoSerializer
    implements PrimitiveSerializer<WorkLeavePublishCriteriaDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeavePublishCriteriaDto,
    _$WorkLeavePublishCriteriaDto,
  ];

  @override
  final String wireName = r'WorkLeavePublishCriteriaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeavePublishCriteriaDto object, {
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
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'criteria';
    yield serializers.serialize(
      object.criteria,
      specifiedType: const FullType(BuiltList, [
        FullType(WorkLeaveCriterionDto),
      ]),
    );
    yield r'permitted_sources';
    yield serializers.serialize(
      object.permittedSources,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeavePublishCriteriaDto object, {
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
    required WorkLeavePublishCriteriaDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'criteria':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(WorkLeaveCriterionDto),
                    ]),
                  )
                  as BuiltList<WorkLeaveCriterionDto>;
          result.criteria.replace(valueDes);
          break;
        case r'permitted_sources':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.permittedSources.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeavePublishCriteriaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeavePublishCriteriaDtoBuilder();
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
