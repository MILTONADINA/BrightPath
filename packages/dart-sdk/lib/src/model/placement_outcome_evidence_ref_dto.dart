//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_outcome_evidence_ref_dto.g.dart';

/// PlacementOutcomeEvidenceRefDto
///
/// Properties:
/// * [kind]
/// * [id]
@BuiltValue()
abstract class PlacementOutcomeEvidenceRefDto
    implements
        Built<
          PlacementOutcomeEvidenceRefDto,
          PlacementOutcomeEvidenceRefDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  PlacementOutcomeEvidenceRefDtoKindEnum get kind;
  // enum kindEnum {  log_entry,  assessment_component,  };

  @BuiltValueField(wireName: r'id')
  String get id;

  PlacementOutcomeEvidenceRefDto._();

  factory PlacementOutcomeEvidenceRefDto([
    void updates(PlacementOutcomeEvidenceRefDtoBuilder b),
  ]) = _$PlacementOutcomeEvidenceRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementOutcomeEvidenceRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementOutcomeEvidenceRefDto> get serializer =>
      _$PlacementOutcomeEvidenceRefDtoSerializer();
}

class _$PlacementOutcomeEvidenceRefDtoSerializer
    implements PrimitiveSerializer<PlacementOutcomeEvidenceRefDto> {
  @override
  final Iterable<Type> types = const [
    PlacementOutcomeEvidenceRefDto,
    _$PlacementOutcomeEvidenceRefDto,
  ];

  @override
  final String wireName = r'PlacementOutcomeEvidenceRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementOutcomeEvidenceRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PlacementOutcomeEvidenceRefDtoKindEnum),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementOutcomeEvidenceRefDto object, {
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
    required PlacementOutcomeEvidenceRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementOutcomeEvidenceRefDtoKindEnum,
                    ),
                  )
                  as PlacementOutcomeEvidenceRefDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementOutcomeEvidenceRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementOutcomeEvidenceRefDtoBuilder();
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

class PlacementOutcomeEvidenceRefDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'log_entry')
  static const PlacementOutcomeEvidenceRefDtoKindEnum logEntry =
      _$placementOutcomeEvidenceRefDtoKindEnum_logEntry;
  @BuiltValueEnumConst(wireName: r'assessment_component')
  static const PlacementOutcomeEvidenceRefDtoKindEnum assessmentComponent =
      _$placementOutcomeEvidenceRefDtoKindEnum_assessmentComponent;

  static Serializer<PlacementOutcomeEvidenceRefDtoKindEnum> get serializer =>
      _$placementOutcomeEvidenceRefDtoKindEnumSerializer;

  const PlacementOutcomeEvidenceRefDtoKindEnum._(String name) : super(name);

  static BuiltSet<PlacementOutcomeEvidenceRefDtoKindEnum> get values =>
      _$placementOutcomeEvidenceRefDtoKindEnumValues;
  static PlacementOutcomeEvidenceRefDtoKindEnum valueOf(String name) =>
      _$placementOutcomeEvidenceRefDtoKindEnumValueOf(name);
}
