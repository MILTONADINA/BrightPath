//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_activate_metric_dto.g.dart';

/// AlumniOutcomesActivateMetricDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One intent per activation
/// * [name]
/// * [eventInventoryRef]
/// * [purpose]
/// * [legalBasisRef]
/// * [population]
/// * [denominatorRule]
/// * [nonresponseRule]
/// * [window]
/// * [retention]
/// * [minCohort]
/// * [accessRule]
/// * [correctionRoute]
/// * [killSwitchOwnerRef]
@BuiltValue()
abstract class AlumniOutcomesActivateMetricDto
    implements
        Built<
          AlumniOutcomesActivateMetricDto,
          AlumniOutcomesActivateMetricDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One intent per activation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'event_inventory_ref')
  String? get eventInventoryRef;

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'legal_basis_ref')
  String? get legalBasisRef;

  @BuiltValueField(wireName: r'population')
  String? get population;

  @BuiltValueField(wireName: r'denominator_rule')
  String? get denominatorRule;

  @BuiltValueField(wireName: r'nonresponse_rule')
  String? get nonresponseRule;

  @BuiltValueField(wireName: r'window')
  String? get window;

  @BuiltValueField(wireName: r'retention')
  String? get retention;

  @BuiltValueField(wireName: r'min_cohort')
  num? get minCohort;

  @BuiltValueField(wireName: r'access_rule')
  String? get accessRule;

  @BuiltValueField(wireName: r'correction_route')
  String? get correctionRoute;

  @BuiltValueField(wireName: r'kill_switch_owner_ref')
  String? get killSwitchOwnerRef;

  AlumniOutcomesActivateMetricDto._();

  factory AlumniOutcomesActivateMetricDto([
    void updates(AlumniOutcomesActivateMetricDtoBuilder b),
  ]) = _$AlumniOutcomesActivateMetricDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesActivateMetricDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesActivateMetricDto> get serializer =>
      _$AlumniOutcomesActivateMetricDtoSerializer();
}

class _$AlumniOutcomesActivateMetricDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesActivateMetricDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesActivateMetricDto,
    _$AlumniOutcomesActivateMetricDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesActivateMetricDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesActivateMetricDto object, {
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
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.eventInventoryRef != null) {
      yield r'event_inventory_ref';
      yield serializers.serialize(
        object.eventInventoryRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(String),
      );
    }
    if (object.legalBasisRef != null) {
      yield r'legal_basis_ref';
      yield serializers.serialize(
        object.legalBasisRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.population != null) {
      yield r'population';
      yield serializers.serialize(
        object.population,
        specifiedType: const FullType(String),
      );
    }
    if (object.denominatorRule != null) {
      yield r'denominator_rule';
      yield serializers.serialize(
        object.denominatorRule,
        specifiedType: const FullType(String),
      );
    }
    if (object.nonresponseRule != null) {
      yield r'nonresponse_rule';
      yield serializers.serialize(
        object.nonresponseRule,
        specifiedType: const FullType(String),
      );
    }
    if (object.window != null) {
      yield r'window';
      yield serializers.serialize(
        object.window,
        specifiedType: const FullType(String),
      );
    }
    if (object.retention != null) {
      yield r'retention';
      yield serializers.serialize(
        object.retention,
        specifiedType: const FullType(String),
      );
    }
    if (object.minCohort != null) {
      yield r'min_cohort';
      yield serializers.serialize(
        object.minCohort,
        specifiedType: const FullType(num),
      );
    }
    if (object.accessRule != null) {
      yield r'access_rule';
      yield serializers.serialize(
        object.accessRule,
        specifiedType: const FullType(String),
      );
    }
    if (object.correctionRoute != null) {
      yield r'correction_route';
      yield serializers.serialize(
        object.correctionRoute,
        specifiedType: const FullType(String),
      );
    }
    if (object.killSwitchOwnerRef != null) {
      yield r'kill_switch_owner_ref';
      yield serializers.serialize(
        object.killSwitchOwnerRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesActivateMetricDto object, {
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
    required AlumniOutcomesActivateMetricDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'event_inventory_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventInventoryRef = valueDes;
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
        case r'legal_basis_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.legalBasisRef = valueDes;
          break;
        case r'population':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.population = valueDes;
          break;
        case r'denominator_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.denominatorRule = valueDes;
          break;
        case r'nonresponse_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nonresponseRule = valueDes;
          break;
        case r'window':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.window = valueDes;
          break;
        case r'retention':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retention = valueDes;
          break;
        case r'min_cohort':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minCohort = valueDes;
          break;
        case r'access_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accessRule = valueDes;
          break;
        case r'correction_route':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionRoute = valueDes;
          break;
        case r'kill_switch_owner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.killSwitchOwnerRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesActivateMetricDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesActivateMetricDtoBuilder();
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
