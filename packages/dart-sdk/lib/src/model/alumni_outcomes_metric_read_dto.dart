//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_metric_read_dto.g.dart';

/// AlumniOutcomesMetricReadDto
///
/// Properties:
/// * [id]
/// * [asOf]
/// * [completeness]
/// * [suppressed]
/// * [missingElements]
/// * [numerator]
/// * [denominator]
/// * [nonresponseCount]
@BuiltValue()
abstract class AlumniOutcomesMetricReadDto
    implements
        Built<AlumniOutcomesMetricReadDto, AlumniOutcomesMetricReadDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'as_of')
  DateTime? get asOf;

  @BuiltValueField(wireName: r'completeness')
  AlumniOutcomesMetricReadDtoCompletenessEnum get completeness;
  // enum completenessEnum {  NOT_MEASURED,  INCOMPLETE,  COMPLETE,  };

  @BuiltValueField(wireName: r'suppressed')
  bool get suppressed;

  @BuiltValueField(wireName: r'missing_elements')
  BuiltList<AlumniOutcomesMetricReadDtoMissingElementsEnum> get missingElements;
  // enum missingElementsEnum {  event_inventory_ref,  purpose,  legal_basis_ref,  population,  denominator_rule,  nonresponse_rule,  window,  retention,  min_cohort,  access_rule,  correction_route,  kill_switch_owner_ref,  };

  @BuiltValueField(wireName: r'numerator')
  String? get numerator;

  @BuiltValueField(wireName: r'denominator')
  String? get denominator;

  @BuiltValueField(wireName: r'nonresponse_count')
  num? get nonresponseCount;

  AlumniOutcomesMetricReadDto._();

  factory AlumniOutcomesMetricReadDto([
    void updates(AlumniOutcomesMetricReadDtoBuilder b),
  ]) = _$AlumniOutcomesMetricReadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesMetricReadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesMetricReadDto> get serializer =>
      _$AlumniOutcomesMetricReadDtoSerializer();
}

class _$AlumniOutcomesMetricReadDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesMetricReadDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesMetricReadDto,
    _$AlumniOutcomesMetricReadDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesMetricReadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesMetricReadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'as_of';
    yield object.asOf == null
        ? null
        : serializers.serialize(
            object.asOf,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(
        AlumniOutcomesMetricReadDtoCompletenessEnum,
      ),
    );
    yield r'suppressed';
    yield serializers.serialize(
      object.suppressed,
      specifiedType: const FullType(bool),
    );
    yield r'missing_elements';
    yield serializers.serialize(
      object.missingElements,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniOutcomesMetricReadDtoMissingElementsEnum),
      ]),
    );
    yield r'numerator';
    yield object.numerator == null
        ? null
        : serializers.serialize(
            object.numerator,
            specifiedType: const FullType.nullable(String),
          );
    yield r'denominator';
    yield object.denominator == null
        ? null
        : serializers.serialize(
            object.denominator,
            specifiedType: const FullType.nullable(String),
          );
    yield r'nonresponse_count';
    yield object.nonresponseCount == null
        ? null
        : serializers.serialize(
            object.nonresponseCount,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesMetricReadDto object, {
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
    required AlumniOutcomesMetricReadDtoBuilder result,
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
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.asOf = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesMetricReadDtoCompletenessEnum,
                    ),
                  )
                  as AlumniOutcomesMetricReadDtoCompletenessEnum;
          result.completeness = valueDes;
          break;
        case r'suppressed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.suppressed = valueDes;
          break;
        case r'missing_elements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniOutcomesMetricReadDtoMissingElementsEnum),
                    ]),
                  )
                  as BuiltList<AlumniOutcomesMetricReadDtoMissingElementsEnum>;
          result.missingElements.replace(valueDes);
          break;
        case r'numerator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.numerator = valueDes;
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.denominator = valueDes;
          break;
        case r'nonresponse_count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.nonresponseCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesMetricReadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesMetricReadDtoBuilder();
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

class AlumniOutcomesMetricReadDtoCompletenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_MEASURED')
  static const AlumniOutcomesMetricReadDtoCompletenessEnum NOT_MEASURED =
      _$alumniOutcomesMetricReadDtoCompletenessEnum_NOT_MEASURED;
  @BuiltValueEnumConst(wireName: r'INCOMPLETE')
  static const AlumniOutcomesMetricReadDtoCompletenessEnum INCOMPLETE =
      _$alumniOutcomesMetricReadDtoCompletenessEnum_INCOMPLETE;
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const AlumniOutcomesMetricReadDtoCompletenessEnum COMPLETE =
      _$alumniOutcomesMetricReadDtoCompletenessEnum_COMPLETE;

  static Serializer<AlumniOutcomesMetricReadDtoCompletenessEnum>
  get serializer => _$alumniOutcomesMetricReadDtoCompletenessEnumSerializer;

  const AlumniOutcomesMetricReadDtoCompletenessEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesMetricReadDtoCompletenessEnum> get values =>
      _$alumniOutcomesMetricReadDtoCompletenessEnumValues;
  static AlumniOutcomesMetricReadDtoCompletenessEnum valueOf(String name) =>
      _$alumniOutcomesMetricReadDtoCompletenessEnumValueOf(name);
}

class AlumniOutcomesMetricReadDtoMissingElementsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'event_inventory_ref')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum
  eventInventoryRef =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_eventInventoryRef;
  @BuiltValueEnumConst(wireName: r'purpose')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum purpose =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_purpose;
  @BuiltValueEnumConst(wireName: r'legal_basis_ref')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum legalBasisRef =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_legalBasisRef;
  @BuiltValueEnumConst(wireName: r'population')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum population =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_population;
  @BuiltValueEnumConst(wireName: r'denominator_rule')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum denominatorRule =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_denominatorRule;
  @BuiltValueEnumConst(wireName: r'nonresponse_rule')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum nonresponseRule =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_nonresponseRule;
  @BuiltValueEnumConst(wireName: r'window')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum window =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_window;
  @BuiltValueEnumConst(wireName: r'retention')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum retention =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_retention;
  @BuiltValueEnumConst(wireName: r'min_cohort')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum minCohort =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_minCohort;
  @BuiltValueEnumConst(wireName: r'access_rule')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum accessRule =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_accessRule;
  @BuiltValueEnumConst(wireName: r'correction_route')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum correctionRoute =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_correctionRoute;
  @BuiltValueEnumConst(wireName: r'kill_switch_owner_ref')
  static const AlumniOutcomesMetricReadDtoMissingElementsEnum
  killSwitchOwnerRef =
      _$alumniOutcomesMetricReadDtoMissingElementsEnum_killSwitchOwnerRef;

  static Serializer<AlumniOutcomesMetricReadDtoMissingElementsEnum>
  get serializer => _$alumniOutcomesMetricReadDtoMissingElementsEnumSerializer;

  const AlumniOutcomesMetricReadDtoMissingElementsEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesMetricReadDtoMissingElementsEnum> get values =>
      _$alumniOutcomesMetricReadDtoMissingElementsEnumValues;
  static AlumniOutcomesMetricReadDtoMissingElementsEnum valueOf(String name) =>
      _$alumniOutcomesMetricReadDtoMissingElementsEnumValueOf(name);
}
