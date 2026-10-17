//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_evidence_dto.g.dart';

/// AssessmentEvidenceDto
///
/// Properties:
/// * [kind]
/// * [id]
/// * [version]
/// * [verified] - True only when the server found this exact record in the employee scope; false when the id and version are what the assessor asserted
@BuiltValue()
abstract class AssessmentEvidenceDto
    implements Built<AssessmentEvidenceDto, AssessmentEvidenceDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// True only when the server found this exact record in the employee scope; false when the id and version are what the assessor asserted
  @BuiltValueField(wireName: r'verified')
  bool get verified;

  AssessmentEvidenceDto._();

  factory AssessmentEvidenceDto([
    void updates(AssessmentEvidenceDtoBuilder b),
  ]) = _$AssessmentEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentEvidenceDto> get serializer =>
      _$AssessmentEvidenceDtoSerializer();
}

class _$AssessmentEvidenceDtoSerializer
    implements PrimitiveSerializer<AssessmentEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentEvidenceDto,
    _$AssessmentEvidenceDto,
  ];

  @override
  final String wireName = r'AssessmentEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'verified';
    yield serializers.serialize(
      object.verified,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentEvidenceDto object, {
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
    required AssessmentEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.kind = valueDes;
          break;
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'verified':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.verified = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentEvidenceDtoBuilder();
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
