//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/placement_assessment_schema_component_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_assessment_schema_dto.g.dart';

/// PlacementAssessmentSchemaDto
///
/// Properties:
/// * [intentId]
/// * [schemaVersion] - Next schema version for the programme (current + 1)
/// * [accreditorRef] - Accreditor or programme rule version this schema implements
/// * [components]
@BuiltValue()
abstract class PlacementAssessmentSchemaDto
    implements
        Built<
          PlacementAssessmentSchemaDto,
          PlacementAssessmentSchemaDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Next schema version for the programme (current + 1)
  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  /// Accreditor or programme rule version this schema implements
  @BuiltValueField(wireName: r'accreditor_ref')
  String get accreditorRef;

  @BuiltValueField(wireName: r'components')
  BuiltList<PlacementAssessmentSchemaComponentDto> get components;

  PlacementAssessmentSchemaDto._();

  factory PlacementAssessmentSchemaDto([
    void updates(PlacementAssessmentSchemaDtoBuilder b),
  ]) = _$PlacementAssessmentSchemaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementAssessmentSchemaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementAssessmentSchemaDto> get serializer =>
      _$PlacementAssessmentSchemaDtoSerializer();
}

class _$PlacementAssessmentSchemaDtoSerializer
    implements PrimitiveSerializer<PlacementAssessmentSchemaDto> {
  @override
  final Iterable<Type> types = const [
    PlacementAssessmentSchemaDto,
    _$PlacementAssessmentSchemaDto,
  ];

  @override
  final String wireName = r'PlacementAssessmentSchemaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementAssessmentSchemaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
        FullType(PlacementAssessmentSchemaComponentDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementAssessmentSchemaDto object, {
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
    required PlacementAssessmentSchemaDtoBuilder result,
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
                      FullType(PlacementAssessmentSchemaComponentDto),
                    ]),
                  )
                  as BuiltList<PlacementAssessmentSchemaComponentDto>;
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
  PlacementAssessmentSchemaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementAssessmentSchemaDtoBuilder();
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
