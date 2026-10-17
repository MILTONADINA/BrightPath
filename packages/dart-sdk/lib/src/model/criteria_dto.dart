//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/criterion_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'criteria_dto.g.dart';

/// CriteriaDto
///
/// Properties:
/// * [organizationId]
/// * [expectedVersion]
/// * [effectiveFrom] - First effective day
/// * [criteria]
/// * [permittedSources]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class CriteriaDto implements Built<CriteriaDto, CriteriaDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// First effective day
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'criteria')
  BuiltList<CriterionDto> get criteria;

  @BuiltValueField(wireName: r'permitted_sources')
  BuiltList<CriteriaDtoPermittedSourcesEnum> get permittedSources;
  // enum permittedSourcesEnum {  ABSENCE_RECORD,  OBSERVATION_NOTES,  TIMESHEET_VERSION,  LEAVE_REQUEST_VERSION,  STUDENT_FEEDBACK,  GUARDIAN_FEEDBACK,  };

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CriteriaDto._();

  factory CriteriaDto([void updates(CriteriaDtoBuilder b)]) = _$CriteriaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CriteriaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CriteriaDto> get serializer => _$CriteriaDtoSerializer();
}

class _$CriteriaDtoSerializer implements PrimitiveSerializer<CriteriaDto> {
  @override
  final Iterable<Type> types = const [CriteriaDto, _$CriteriaDto];

  @override
  final String wireName = r'CriteriaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CriteriaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'criteria';
    yield serializers.serialize(
      object.criteria,
      specifiedType: const FullType(BuiltList, [FullType(CriterionDto)]),
    );
    yield r'permitted_sources';
    yield serializers.serialize(
      object.permittedSources,
      specifiedType: const FullType(BuiltList, [
        FullType(CriteriaDtoPermittedSourcesEnum),
      ]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CriteriaDto object, {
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
    required CriteriaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'criteria':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(CriterionDto)]),
          ) as BuiltList<CriterionDto>;
          result.criteria.replace(valueDes);
          break;
        case r'permitted_sources':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(CriteriaDtoPermittedSourcesEnum),
            ]),
          ) as BuiltList<CriteriaDtoPermittedSourcesEnum>;
          result.permittedSources.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CriteriaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CriteriaDtoBuilder();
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

class CriteriaDtoPermittedSourcesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ABSENCE_RECORD')
  static const CriteriaDtoPermittedSourcesEnum ABSENCE_RECORD =
      _$criteriaDtoPermittedSourcesEnum_ABSENCE_RECORD;
  @BuiltValueEnumConst(wireName: r'OBSERVATION_NOTES')
  static const CriteriaDtoPermittedSourcesEnum OBSERVATION_NOTES =
      _$criteriaDtoPermittedSourcesEnum_OBSERVATION_NOTES;
  @BuiltValueEnumConst(wireName: r'TIMESHEET_VERSION')
  static const CriteriaDtoPermittedSourcesEnum TIMESHEET_VERSION =
      _$criteriaDtoPermittedSourcesEnum_TIMESHEET_VERSION;
  @BuiltValueEnumConst(wireName: r'LEAVE_REQUEST_VERSION')
  static const CriteriaDtoPermittedSourcesEnum LEAVE_REQUEST_VERSION =
      _$criteriaDtoPermittedSourcesEnum_LEAVE_REQUEST_VERSION;
  @BuiltValueEnumConst(wireName: r'STUDENT_FEEDBACK')
  static const CriteriaDtoPermittedSourcesEnum STUDENT_FEEDBACK =
      _$criteriaDtoPermittedSourcesEnum_STUDENT_FEEDBACK;
  @BuiltValueEnumConst(wireName: r'GUARDIAN_FEEDBACK')
  static const CriteriaDtoPermittedSourcesEnum GUARDIAN_FEEDBACK =
      _$criteriaDtoPermittedSourcesEnum_GUARDIAN_FEEDBACK;

  static Serializer<CriteriaDtoPermittedSourcesEnum> get serializer =>
      _$criteriaDtoPermittedSourcesEnumSerializer;

  const CriteriaDtoPermittedSourcesEnum._(String name) : super(name);

  static BuiltSet<CriteriaDtoPermittedSourcesEnum> get values =>
      _$criteriaDtoPermittedSourcesEnumValues;
  static CriteriaDtoPermittedSourcesEnum valueOf(String name) =>
      _$criteriaDtoPermittedSourcesEnumValueOf(name);
}
