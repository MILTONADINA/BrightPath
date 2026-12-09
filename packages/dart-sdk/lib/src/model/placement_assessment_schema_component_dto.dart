//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_assessment_schema_component_dto.g.dart';

/// PlacementAssessmentSchemaComponentDto
///
/// Properties:
/// * [componentKey]
/// * [label]
/// * [scaleKind]
/// * [scaleValues] - Allowed outcome labels (categorical scale only)
/// * [scaleMin] - Decimal string (numeric scale only)
/// * [scaleMax] - Decimal string (numeric scale only)
/// * [passingValues] - Categorical outcomes that satisfy this component
/// * [passingMin] - Numeric minimum that satisfies this component (decimal string)
/// * [weightPercent] - Share of the schema in percent (decimal string). All components carry a weight or none does; weights sum to 100
/// * [requiredRoles] - Assessor roles that must each record this component. A second assessor exists only when a second role is listed
@BuiltValue()
abstract class PlacementAssessmentSchemaComponentDto
    implements
        Built<
          PlacementAssessmentSchemaComponentDto,
          PlacementAssessmentSchemaComponentDtoBuilder
        > {
  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'scale_kind')
  PlacementAssessmentSchemaComponentDtoScaleKindEnum get scaleKind;
  // enum scaleKindEnum {  categorical,  numeric,  };

  /// Allowed outcome labels (categorical scale only)
  @BuiltValueField(wireName: r'scale_values')
  BuiltList<String>? get scaleValues;

  /// Decimal string (numeric scale only)
  @BuiltValueField(wireName: r'scale_min')
  String? get scaleMin;

  /// Decimal string (numeric scale only)
  @BuiltValueField(wireName: r'scale_max')
  String? get scaleMax;

  /// Categorical outcomes that satisfy this component
  @BuiltValueField(wireName: r'passing_values')
  BuiltList<String>? get passingValues;

  /// Numeric minimum that satisfies this component (decimal string)
  @BuiltValueField(wireName: r'passing_min')
  String? get passingMin;

  /// Share of the schema in percent (decimal string). All components carry a weight or none does; weights sum to 100
  @BuiltValueField(wireName: r'weight_percent')
  String? get weightPercent;

  /// Assessor roles that must each record this component. A second assessor exists only when a second role is listed
  @BuiltValueField(wireName: r'required_roles')
  BuiltList<String> get requiredRoles;

  PlacementAssessmentSchemaComponentDto._();

  factory PlacementAssessmentSchemaComponentDto([
    void updates(PlacementAssessmentSchemaComponentDtoBuilder b),
  ]) = _$PlacementAssessmentSchemaComponentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementAssessmentSchemaComponentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementAssessmentSchemaComponentDto> get serializer =>
      _$PlacementAssessmentSchemaComponentDtoSerializer();
}

class _$PlacementAssessmentSchemaComponentDtoSerializer
    implements PrimitiveSerializer<PlacementAssessmentSchemaComponentDto> {
  @override
  final Iterable<Type> types = const [
    PlacementAssessmentSchemaComponentDto,
    _$PlacementAssessmentSchemaComponentDto,
  ];

  @override
  final String wireName = r'PlacementAssessmentSchemaComponentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementAssessmentSchemaComponentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'scale_kind';
    yield serializers.serialize(
      object.scaleKind,
      specifiedType: const FullType(
        PlacementAssessmentSchemaComponentDtoScaleKindEnum,
      ),
    );
    if (object.scaleValues != null) {
      yield r'scale_values';
      yield serializers.serialize(
        object.scaleValues,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.scaleMin != null) {
      yield r'scale_min';
      yield serializers.serialize(
        object.scaleMin,
        specifiedType: const FullType(String),
      );
    }
    if (object.scaleMax != null) {
      yield r'scale_max';
      yield serializers.serialize(
        object.scaleMax,
        specifiedType: const FullType(String),
      );
    }
    if (object.passingValues != null) {
      yield r'passing_values';
      yield serializers.serialize(
        object.passingValues,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.passingMin != null) {
      yield r'passing_min';
      yield serializers.serialize(
        object.passingMin,
        specifiedType: const FullType(String),
      );
    }
    if (object.weightPercent != null) {
      yield r'weight_percent';
      yield serializers.serialize(
        object.weightPercent,
        specifiedType: const FullType(String),
      );
    }
    yield r'required_roles';
    yield serializers.serialize(
      object.requiredRoles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementAssessmentSchemaComponentDto object, {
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
    required PlacementAssessmentSchemaComponentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'component_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentKey = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'scale_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementAssessmentSchemaComponentDtoScaleKindEnum,
                    ),
                  )
                  as PlacementAssessmentSchemaComponentDtoScaleKindEnum;
          result.scaleKind = valueDes;
          break;
        case r'scale_values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.scaleValues.replace(valueDes);
          break;
        case r'scale_min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scaleMin = valueDes;
          break;
        case r'scale_max':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scaleMax = valueDes;
          break;
        case r'passing_values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.passingValues.replace(valueDes);
          break;
        case r'passing_min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.passingMin = valueDes;
          break;
        case r'weight_percent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.weightPercent = valueDes;
          break;
        case r'required_roles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requiredRoles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementAssessmentSchemaComponentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementAssessmentSchemaComponentDtoBuilder();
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

class PlacementAssessmentSchemaComponentDtoScaleKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'categorical')
  static const PlacementAssessmentSchemaComponentDtoScaleKindEnum categorical =
      _$placementAssessmentSchemaComponentDtoScaleKindEnum_categorical;
  @BuiltValueEnumConst(wireName: r'numeric')
  static const PlacementAssessmentSchemaComponentDtoScaleKindEnum numeric =
      _$placementAssessmentSchemaComponentDtoScaleKindEnum_numeric;

  static Serializer<PlacementAssessmentSchemaComponentDtoScaleKindEnum>
  get serializer =>
      _$placementAssessmentSchemaComponentDtoScaleKindEnumSerializer;

  const PlacementAssessmentSchemaComponentDtoScaleKindEnum._(String name)
    : super(name);

  static BuiltSet<PlacementAssessmentSchemaComponentDtoScaleKindEnum>
  get values => _$placementAssessmentSchemaComponentDtoScaleKindEnumValues;
  static PlacementAssessmentSchemaComponentDtoScaleKindEnum valueOf(
    String name,
  ) => _$placementAssessmentSchemaComponentDtoScaleKindEnumValueOf(name);
}
