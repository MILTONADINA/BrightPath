//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_provenance_dto.g.dart';

/// TvetCompetencyProvenanceDto
///
/// Properties:
/// * [source_]
/// * [reference]
@BuiltValue()
abstract class TvetCompetencyProvenanceDto
    implements
        Built<TvetCompetencyProvenanceDto, TvetCompetencyProvenanceDtoBuilder> {
  @BuiltValueField(wireName: r'source')
  String get source_;

  @BuiltValueField(wireName: r'reference')
  String get reference;

  TvetCompetencyProvenanceDto._();

  factory TvetCompetencyProvenanceDto([
    void updates(TvetCompetencyProvenanceDtoBuilder b),
  ]) = _$TvetCompetencyProvenanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyProvenanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyProvenanceDto> get serializer =>
      _$TvetCompetencyProvenanceDtoSerializer();
}

class _$TvetCompetencyProvenanceDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyProvenanceDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyProvenanceDto,
    _$TvetCompetencyProvenanceDto,
  ];

  @override
  final String wireName = r'TvetCompetencyProvenanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyProvenanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(String),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyProvenanceDto object, {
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
    required TvetCompetencyProvenanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.source_ = valueDes;
          break;
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyProvenanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyProvenanceDtoBuilder();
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
