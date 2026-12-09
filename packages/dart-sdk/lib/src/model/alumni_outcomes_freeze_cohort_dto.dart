//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_freeze_cohort_dto.g.dart';

/// AlumniOutcomesFreezeCohortDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One intent per cohort freeze
/// * [purpose]
/// * [periodStart]
/// * [periodEnd]
/// * [graduationYearFrom]
/// * [graduationYearTo]
/// * [provenanceRef] - Provenance reference
/// * [selectionBiasNote] - Selection-bias limits
@BuiltValue()
abstract class AlumniOutcomesFreezeCohortDto
    implements
        Built<
          AlumniOutcomesFreezeCohortDto,
          AlumniOutcomesFreezeCohortDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One intent per cohort freeze
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  AlumniOutcomesFreezeCohortDtoPurposeEnum get purpose;
  // enum purposeEnum {  RESEARCH,  REGULATORY,  };

  @BuiltValueField(wireName: r'period_start')
  Date get periodStart;

  @BuiltValueField(wireName: r'period_end')
  Date get periodEnd;

  @BuiltValueField(wireName: r'graduation_year_from')
  num get graduationYearFrom;

  @BuiltValueField(wireName: r'graduation_year_to')
  num get graduationYearTo;

  /// Provenance reference
  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  /// Selection-bias limits
  @BuiltValueField(wireName: r'selection_bias_note')
  String get selectionBiasNote;

  AlumniOutcomesFreezeCohortDto._();

  factory AlumniOutcomesFreezeCohortDto([
    void updates(AlumniOutcomesFreezeCohortDtoBuilder b),
  ]) = _$AlumniOutcomesFreezeCohortDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesFreezeCohortDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesFreezeCohortDto> get serializer =>
      _$AlumniOutcomesFreezeCohortDtoSerializer();
}

class _$AlumniOutcomesFreezeCohortDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesFreezeCohortDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesFreezeCohortDto,
    _$AlumniOutcomesFreezeCohortDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesFreezeCohortDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesFreezeCohortDto object, {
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
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(AlumniOutcomesFreezeCohortDtoPurposeEnum),
    );
    yield r'period_start';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(Date),
    );
    yield r'period_end';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(Date),
    );
    yield r'graduation_year_from';
    yield serializers.serialize(
      object.graduationYearFrom,
      specifiedType: const FullType(num),
    );
    yield r'graduation_year_to';
    yield serializers.serialize(
      object.graduationYearTo,
      specifiedType: const FullType(num),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'selection_bias_note';
    yield serializers.serialize(
      object.selectionBiasNote,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesFreezeCohortDto object, {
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
    required AlumniOutcomesFreezeCohortDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesFreezeCohortDtoPurposeEnum,
                    ),
                  )
                  as AlumniOutcomesFreezeCohortDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'period_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.periodStart = valueDes;
          break;
        case r'period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.periodEnd = valueDes;
          break;
        case r'graduation_year_from':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.graduationYearFrom = valueDes;
          break;
        case r'graduation_year_to':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.graduationYearTo = valueDes;
          break;
        case r'provenance_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provenanceRef = valueDes;
          break;
        case r'selection_bias_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.selectionBiasNote = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesFreezeCohortDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesFreezeCohortDtoBuilder();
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

class AlumniOutcomesFreezeCohortDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniOutcomesFreezeCohortDtoPurposeEnum RESEARCH =
      _$alumniOutcomesFreezeCohortDtoPurposeEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'REGULATORY')
  static const AlumniOutcomesFreezeCohortDtoPurposeEnum REGULATORY =
      _$alumniOutcomesFreezeCohortDtoPurposeEnum_REGULATORY;

  static Serializer<AlumniOutcomesFreezeCohortDtoPurposeEnum> get serializer =>
      _$alumniOutcomesFreezeCohortDtoPurposeEnumSerializer;

  const AlumniOutcomesFreezeCohortDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<AlumniOutcomesFreezeCohortDtoPurposeEnum> get values =>
      _$alumniOutcomesFreezeCohortDtoPurposeEnumValues;
  static AlumniOutcomesFreezeCohortDtoPurposeEnum valueOf(String name) =>
      _$alumniOutcomesFreezeCohortDtoPurposeEnumValueOf(name);
}
