//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_create_programme_reference_dto.g.dart';

/// TvetCompetencyCreateProgrammeReferenceDto
///
/// Properties:
/// * [organizationId]
/// * [unitVersionId]
/// * [intentId]
@BuiltValue()
abstract class TvetCompetencyCreateProgrammeReferenceDto
    implements
        Built<
          TvetCompetencyCreateProgrammeReferenceDto,
          TvetCompetencyCreateProgrammeReferenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'unit_version_id')
  String get unitVersionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TvetCompetencyCreateProgrammeReferenceDto._();

  factory TvetCompetencyCreateProgrammeReferenceDto([
    void updates(TvetCompetencyCreateProgrammeReferenceDtoBuilder b),
  ]) = _$TvetCompetencyCreateProgrammeReferenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyCreateProgrammeReferenceDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyCreateProgrammeReferenceDto> get serializer =>
      _$TvetCompetencyCreateProgrammeReferenceDtoSerializer();
}

class _$TvetCompetencyCreateProgrammeReferenceDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyCreateProgrammeReferenceDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyCreateProgrammeReferenceDto,
    _$TvetCompetencyCreateProgrammeReferenceDto,
  ];

  @override
  final String wireName = r'TvetCompetencyCreateProgrammeReferenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyCreateProgrammeReferenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'unit_version_id';
    yield serializers.serialize(
      object.unitVersionId,
      specifiedType: const FullType(String),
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
    TvetCompetencyCreateProgrammeReferenceDto object, {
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
    required TvetCompetencyCreateProgrammeReferenceDtoBuilder result,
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
        case r'unit_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitVersionId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyCreateProgrammeReferenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyCreateProgrammeReferenceDtoBuilder();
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
