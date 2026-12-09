//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_record_outcome_dto.g.dart';

/// TvetCompetencyRecordOutcomeDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [componentKey]
/// * [value] - Exact accreditor vocabulary value
/// * [evidenceForm]
/// * [evidenceRefs] - Evidence references (ids)
/// * [accommodationId]
@BuiltValue()
abstract class TvetCompetencyRecordOutcomeDto
    implements
        Built<
          TvetCompetencyRecordOutcomeDto,
          TvetCompetencyRecordOutcomeDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  /// Exact accreditor vocabulary value
  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'evidence_form')
  String get evidenceForm;

  /// Evidence references (ids)
  @BuiltValueField(wireName: r'evidence_refs')
  BuiltList<String> get evidenceRefs;

  @BuiltValueField(wireName: r'accommodation_id')
  String? get accommodationId;

  TvetCompetencyRecordOutcomeDto._();

  factory TvetCompetencyRecordOutcomeDto([
    void updates(TvetCompetencyRecordOutcomeDtoBuilder b),
  ]) = _$TvetCompetencyRecordOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyRecordOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyRecordOutcomeDto> get serializer =>
      _$TvetCompetencyRecordOutcomeDtoSerializer();
}

class _$TvetCompetencyRecordOutcomeDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyRecordOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyRecordOutcomeDto,
    _$TvetCompetencyRecordOutcomeDto,
  ];

  @override
  final String wireName = r'TvetCompetencyRecordOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyRecordOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'evidence_form';
    yield serializers.serialize(
      object.evidenceForm,
      specifiedType: const FullType(String),
    );
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.accommodationId != null) {
      yield r'accommodation_id';
      yield serializers.serialize(
        object.accommodationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyRecordOutcomeDto object, {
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
    required TvetCompetencyRecordOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'component_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentKey = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        case r'evidence_form':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceForm = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceRefs.replace(valueDes);
          break;
        case r'accommodation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accommodationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyRecordOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyRecordOutcomeDtoBuilder();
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
