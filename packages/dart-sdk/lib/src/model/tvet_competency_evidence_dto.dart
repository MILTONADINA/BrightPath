//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_evidence_dto.g.dart';

/// TvetCompetencyEvidenceDto
///
/// Properties:
/// * [componentKey]
/// * [evidenceForms]
@BuiltValue()
abstract class TvetCompetencyEvidenceDto
    implements
        Built<TvetCompetencyEvidenceDto, TvetCompetencyEvidenceDtoBuilder> {
  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  @BuiltValueField(wireName: r'evidence_forms')
  BuiltList<String> get evidenceForms;

  TvetCompetencyEvidenceDto._();

  factory TvetCompetencyEvidenceDto([
    void updates(TvetCompetencyEvidenceDtoBuilder b),
  ]) = _$TvetCompetencyEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyEvidenceDto> get serializer =>
      _$TvetCompetencyEvidenceDtoSerializer();
}

class _$TvetCompetencyEvidenceDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyEvidenceDto,
    _$TvetCompetencyEvidenceDto,
  ];

  @override
  final String wireName = r'TvetCompetencyEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'evidence_forms';
    yield serializers.serialize(
      object.evidenceForms,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyEvidenceDto object, {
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
    required TvetCompetencyEvidenceDtoBuilder result,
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
        case r'evidence_forms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceForms.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyEvidenceDtoBuilder();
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
