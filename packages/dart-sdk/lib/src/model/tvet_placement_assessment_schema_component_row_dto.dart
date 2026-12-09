//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_work_leave_assessment_version_dto_source_refs.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_assessment_schema_component_row_dto.g.dart';

/// TvetPlacementAssessmentSchemaComponentRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [createdAt]
/// * [componentKey]
/// * [schemaId]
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
abstract class TvetPlacementAssessmentSchemaComponentRowDto
    implements
        Built<
          TvetPlacementAssessmentSchemaComponentRowDto,
          TvetPlacementAssessmentSchemaComponentRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  @BuiltValueField(wireName: r'schema_id')
  String get schemaId;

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

  TvetPlacementAssessmentSchemaComponentRowDto._();

  factory TvetPlacementAssessmentSchemaComponentRowDto([
    void updates(TvetPlacementAssessmentSchemaComponentRowDtoBuilder b),
  ]) = _$TvetPlacementAssessmentSchemaComponentRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TvetPlacementAssessmentSchemaComponentRowDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementAssessmentSchemaComponentRowDto>
  get serializer => _$TvetPlacementAssessmentSchemaComponentRowDtoSerializer();
}

class _$TvetPlacementAssessmentSchemaComponentRowDtoSerializer
    implements
        PrimitiveSerializer<TvetPlacementAssessmentSchemaComponentRowDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementAssessmentSchemaComponentRowDto,
    _$TvetPlacementAssessmentSchemaComponentRowDto,
  ];

  @override
  final String wireName = r'TvetPlacementAssessmentSchemaComponentRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementAssessmentSchemaComponentRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'schema_id';
    yield serializers.serialize(
      object.schemaId,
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
    TvetPlacementAssessmentSchemaComponentRowDto object, {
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
    required TvetPlacementAssessmentSchemaComponentRowDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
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
        case r'schema_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaId = valueDes;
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
  TvetPlacementAssessmentSchemaComponentRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementAssessmentSchemaComponentRowDtoBuilder();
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
