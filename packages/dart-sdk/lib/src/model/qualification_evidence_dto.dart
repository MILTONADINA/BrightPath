//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'qualification_evidence_dto.g.dart';

/// QualificationEvidenceDto
///
/// Properties:
/// * [reference]
/// * [version]
/// * [recordedFrom]
@BuiltValue()
abstract class QualificationEvidenceDto
    implements
        Built<QualificationEvidenceDto, QualificationEvidenceDtoBuilder> {
  @BuiltValueField(wireName: r'reference')
  String get reference;

  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'recorded_from')
  String get recordedFrom;

  QualificationEvidenceDto._();

  factory QualificationEvidenceDto(
          [void updates(QualificationEvidenceDtoBuilder b)]) =
      _$QualificationEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(QualificationEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<QualificationEvidenceDto> get serializer =>
      _$QualificationEvidenceDtoSerializer();
}

class _$QualificationEvidenceDtoSerializer
    implements PrimitiveSerializer<QualificationEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    QualificationEvidenceDto,
    _$QualificationEvidenceDto
  ];

  @override
  final String wireName = r'QualificationEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    QualificationEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'recorded_from';
    yield serializers.serialize(
      object.recordedFrom,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    QualificationEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required QualificationEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reference = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.version = valueDes;
          break;
        case r'recorded_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordedFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  QualificationEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = QualificationEvidenceDtoBuilder();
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
