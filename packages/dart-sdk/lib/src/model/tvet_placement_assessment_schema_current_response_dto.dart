//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_placement_assessment_schema_component_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_assessment_schema_current_response_dto.g.dart';

/// TvetPlacementAssessmentSchemaCurrentResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [createdAt]
/// * [intentId]
/// * [publishedBy]
/// * [programId]
/// * [schemaVersion]
/// * [accreditorRef]
/// * [components]
@BuiltValue()
abstract class TvetPlacementAssessmentSchemaCurrentResponseDto
    implements
        Built<
          TvetPlacementAssessmentSchemaCurrentResponseDto,
          TvetPlacementAssessmentSchemaCurrentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'program_id')
  String get programId;

  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  @BuiltValueField(wireName: r'accreditor_ref')
  String get accreditorRef;

  @BuiltValueField(wireName: r'components')
  BuiltList<TvetPlacementAssessmentSchemaComponentRowDto> get components;

  TvetPlacementAssessmentSchemaCurrentResponseDto._();

  factory TvetPlacementAssessmentSchemaCurrentResponseDto([
    void updates(TvetPlacementAssessmentSchemaCurrentResponseDtoBuilder b),
  ]) = _$TvetPlacementAssessmentSchemaCurrentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TvetPlacementAssessmentSchemaCurrentResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementAssessmentSchemaCurrentResponseDto>
  get serializer =>
      _$TvetPlacementAssessmentSchemaCurrentResponseDtoSerializer();
}

class _$TvetPlacementAssessmentSchemaCurrentResponseDtoSerializer
    implements
        PrimitiveSerializer<TvetPlacementAssessmentSchemaCurrentResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementAssessmentSchemaCurrentResponseDto,
    _$TvetPlacementAssessmentSchemaCurrentResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementAssessmentSchemaCurrentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementAssessmentSchemaCurrentResponseDto object, {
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
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
      specifiedType: const FullType(String),
    );
    yield r'program_id';
    yield serializers.serialize(
      object.programId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'accreditor_ref';
    yield serializers.serialize(
      object.accreditorRef,
      specifiedType: const FullType(String),
    );
    yield r'components';
    yield serializers.serialize(
      object.components,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetPlacementAssessmentSchemaComponentRowDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementAssessmentSchemaCurrentResponseDto object, {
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
    required TvetPlacementAssessmentSchemaCurrentResponseDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedBy = valueDes;
          break;
        case r'program_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programId = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
          break;
        case r'accreditor_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accreditorRef = valueDes;
          break;
        case r'components':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetPlacementAssessmentSchemaComponentRowDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementAssessmentSchemaComponentRowDto>;
          result.components.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementAssessmentSchemaCurrentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementAssessmentSchemaCurrentResponseDtoBuilder();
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
