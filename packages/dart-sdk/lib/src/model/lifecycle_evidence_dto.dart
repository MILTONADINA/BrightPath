//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lifecycle_evidence_dto.g.dart';

/// LifecycleEvidenceDto
///
/// Properties:
/// * [reference]
/// * [provenance]
@BuiltValue()
abstract class LifecycleEvidenceDto
    implements Built<LifecycleEvidenceDto, LifecycleEvidenceDtoBuilder> {
  @BuiltValueField(wireName: r'reference')
  String get reference;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  LifecycleEvidenceDto._();

  factory LifecycleEvidenceDto([void updates(LifecycleEvidenceDtoBuilder b)]) =
      _$LifecycleEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LifecycleEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LifecycleEvidenceDto> get serializer =>
      _$LifecycleEvidenceDtoSerializer();
}

class _$LifecycleEvidenceDtoSerializer
    implements PrimitiveSerializer<LifecycleEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    LifecycleEvidenceDto,
    _$LifecycleEvidenceDto
  ];

  @override
  final String wireName = r'LifecycleEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LifecycleEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LifecycleEvidenceDto object, {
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
    required LifecycleEvidenceDtoBuilder result,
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
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LifecycleEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LifecycleEvidenceDtoBuilder();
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
