//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_work_leave_assessment_version_dto_source_refs.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_assessment_requirement_component_dto.g.dart';

/// TvetPlacementAssessmentRequirementComponentDto
///
/// Properties:
/// * [componentKey]
/// * [label]
/// * [scaleKind]
/// * [scaleValues]
/// * [scaleMin] - Exact decimal string
/// * [scaleMax] - Exact decimal string
/// * [passingValues]
/// * [passingMin] - Exact decimal string
/// * [weightPercent] - Exact decimal string
/// * [requiredRoles]
@BuiltValue()
abstract class TvetPlacementAssessmentRequirementComponentDto
    implements
        Built<
          TvetPlacementAssessmentRequirementComponentDto,
          TvetPlacementAssessmentRequirementComponentDtoBuilder
        > {
  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'scale_kind')
  String get scaleKind;

  @BuiltValueField(wireName: r'scale_values')
  StaffWorkLeaveAssessmentVersionDtoSourceRefs? get scaleValues;

  /// Exact decimal string
  @BuiltValueField(wireName: r'scale_min')
  String? get scaleMin;

  /// Exact decimal string
  @BuiltValueField(wireName: r'scale_max')
  String? get scaleMax;

  @BuiltValueField(wireName: r'passing_values')
  StaffWorkLeaveAssessmentVersionDtoSourceRefs? get passingValues;

  /// Exact decimal string
  @BuiltValueField(wireName: r'passing_min')
  String? get passingMin;

  /// Exact decimal string
  @BuiltValueField(wireName: r'weight_percent')
  String? get weightPercent;

  @BuiltValueField(wireName: r'required_roles')
  StaffWorkLeaveAssessmentVersionDtoSourceRefs? get requiredRoles;

  TvetPlacementAssessmentRequirementComponentDto._();

  factory TvetPlacementAssessmentRequirementComponentDto([
    void updates(TvetPlacementAssessmentRequirementComponentDtoBuilder b),
  ]) = _$TvetPlacementAssessmentRequirementComponentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TvetPlacementAssessmentRequirementComponentDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementAssessmentRequirementComponentDto>
  get serializer =>
      _$TvetPlacementAssessmentRequirementComponentDtoSerializer();
}

class _$TvetPlacementAssessmentRequirementComponentDtoSerializer
    implements
        PrimitiveSerializer<TvetPlacementAssessmentRequirementComponentDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementAssessmentRequirementComponentDto,
    _$TvetPlacementAssessmentRequirementComponentDto,
  ];

  @override
  final String wireName = r'TvetPlacementAssessmentRequirementComponentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementAssessmentRequirementComponentDto object, {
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
      specifiedType: const FullType(String),
    );
    yield r'scale_values';
    yield object.scaleValues == null
        ? null
        : serializers.serialize(
            object.scaleValues,
            specifiedType: const FullType.nullable(
              StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            ),
          );
    yield r'scale_min';
    yield object.scaleMin == null
        ? null
        : serializers.serialize(
            object.scaleMin,
            specifiedType: const FullType.nullable(String),
          );
    yield r'scale_max';
    yield object.scaleMax == null
        ? null
        : serializers.serialize(
            object.scaleMax,
            specifiedType: const FullType.nullable(String),
          );
    yield r'passing_values';
    yield object.passingValues == null
        ? null
        : serializers.serialize(
            object.passingValues,
            specifiedType: const FullType.nullable(
              StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            ),
          );
    yield r'passing_min';
    yield object.passingMin == null
        ? null
        : serializers.serialize(
            object.passingMin,
            specifiedType: const FullType.nullable(String),
          );
    yield r'weight_percent';
    yield object.weightPercent == null
        ? null
        : serializers.serialize(
            object.weightPercent,
            specifiedType: const FullType.nullable(String),
          );
    yield r'required_roles';
    yield object.requiredRoles == null
        ? null
        : serializers.serialize(
            object.requiredRoles,
            specifiedType: const FullType.nullable(
              StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementAssessmentRequirementComponentDto object, {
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
    required TvetPlacementAssessmentRequirementComponentDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scaleKind = valueDes;
          break;
        case r'scale_values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffWorkLeaveAssessmentVersionDtoSourceRefs,
                    ),
                  )
                  as StaffWorkLeaveAssessmentVersionDtoSourceRefs?;
          if (valueDes == null) continue;
          result.scaleValues.replace(valueDes);
          break;
        case r'scale_min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.scaleMin = valueDes;
          break;
        case r'scale_max':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.scaleMax = valueDes;
          break;
        case r'passing_values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffWorkLeaveAssessmentVersionDtoSourceRefs,
                    ),
                  )
                  as StaffWorkLeaveAssessmentVersionDtoSourceRefs?;
          if (valueDes == null) continue;
          result.passingValues.replace(valueDes);
          break;
        case r'passing_min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.passingMin = valueDes;
          break;
        case r'weight_percent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.weightPercent = valueDes;
          break;
        case r'required_roles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffWorkLeaveAssessmentVersionDtoSourceRefs,
                    ),
                  )
                  as StaffWorkLeaveAssessmentVersionDtoSourceRefs?;
          if (valueDes == null) continue;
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
  TvetPlacementAssessmentRequirementComponentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementAssessmentRequirementComponentDtoBuilder();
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
