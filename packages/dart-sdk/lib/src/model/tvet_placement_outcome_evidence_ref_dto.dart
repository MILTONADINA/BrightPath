//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_outcome_evidence_ref_dto.g.dart';

/// TvetPlacementOutcomeEvidenceRefDto
///
/// Properties:
/// * [kind]
/// * [id]
@BuiltValue()
abstract class TvetPlacementOutcomeEvidenceRefDto
    implements
        Built<
          TvetPlacementOutcomeEvidenceRefDto,
          TvetPlacementOutcomeEvidenceRefDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  TvetPlacementOutcomeEvidenceRefDtoKindEnum get kind;
  // enum kindEnum {  log_entry,  assessment_component,  };

  @BuiltValueField(wireName: r'id')
  String get id;

  TvetPlacementOutcomeEvidenceRefDto._();

  factory TvetPlacementOutcomeEvidenceRefDto([
    void updates(TvetPlacementOutcomeEvidenceRefDtoBuilder b),
  ]) = _$TvetPlacementOutcomeEvidenceRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementOutcomeEvidenceRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementOutcomeEvidenceRefDto> get serializer =>
      _$TvetPlacementOutcomeEvidenceRefDtoSerializer();
}

class _$TvetPlacementOutcomeEvidenceRefDtoSerializer
    implements PrimitiveSerializer<TvetPlacementOutcomeEvidenceRefDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementOutcomeEvidenceRefDto,
    _$TvetPlacementOutcomeEvidenceRefDto,
  ];

  @override
  final String wireName = r'TvetPlacementOutcomeEvidenceRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementOutcomeEvidenceRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TvetPlacementOutcomeEvidenceRefDtoKindEnum),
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
    TvetPlacementOutcomeEvidenceRefDto object, {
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
    required TvetPlacementOutcomeEvidenceRefDtoBuilder result,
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
                      TvetPlacementOutcomeEvidenceRefDtoKindEnum,
                    ),
                  )
                  as TvetPlacementOutcomeEvidenceRefDtoKindEnum;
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
  TvetPlacementOutcomeEvidenceRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementOutcomeEvidenceRefDtoBuilder();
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

class TvetPlacementOutcomeEvidenceRefDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'log_entry')
  static const TvetPlacementOutcomeEvidenceRefDtoKindEnum logEntry =
      _$tvetPlacementOutcomeEvidenceRefDtoKindEnum_logEntry;
  @BuiltValueEnumConst(wireName: r'assessment_component')
  static const TvetPlacementOutcomeEvidenceRefDtoKindEnum assessmentComponent =
      _$tvetPlacementOutcomeEvidenceRefDtoKindEnum_assessmentComponent;

  static Serializer<TvetPlacementOutcomeEvidenceRefDtoKindEnum>
  get serializer => _$tvetPlacementOutcomeEvidenceRefDtoKindEnumSerializer;

  const TvetPlacementOutcomeEvidenceRefDtoKindEnum._(String name) : super(name);

  static BuiltSet<TvetPlacementOutcomeEvidenceRefDtoKindEnum> get values =>
      _$tvetPlacementOutcomeEvidenceRefDtoKindEnumValues;
  static TvetPlacementOutcomeEvidenceRefDtoKindEnum valueOf(String name) =>
      _$tvetPlacementOutcomeEvidenceRefDtoKindEnumValueOf(name);
}
