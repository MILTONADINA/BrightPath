//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'vehicle_evidence_dto.g.dart';

/// VehicleEvidenceDto
///
/// Properties:
/// * [kind] - Evidence kind, e.g. capacity, insurance, inspection, service. \"capacity\" is always required.
/// * [expiresAt] - When the evidence lapses; omit for evidence that never expires
/// * [reference] - Reference to the document or record (policy number, certificate id)
@BuiltValue()
abstract class VehicleEvidenceDto
    implements Built<VehicleEvidenceDto, VehicleEvidenceDtoBuilder> {
  /// Evidence kind, e.g. capacity, insurance, inspection, service. \"capacity\" is always required.
  @BuiltValueField(wireName: r'kind')
  String get kind;

  /// When the evidence lapses; omit for evidence that never expires
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  /// Reference to the document or record (policy number, certificate id)
  @BuiltValueField(wireName: r'reference')
  String get reference;

  VehicleEvidenceDto._();

  factory VehicleEvidenceDto([void updates(VehicleEvidenceDtoBuilder b)]) =
      _$VehicleEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VehicleEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VehicleEvidenceDto> get serializer =>
      _$VehicleEvidenceDtoSerializer();
}

class _$VehicleEvidenceDtoSerializer
    implements PrimitiveSerializer<VehicleEvidenceDto> {
  @override
  final Iterable<Type> types = const [VehicleEvidenceDto, _$VehicleEvidenceDto];

  @override
  final String wireName = r'VehicleEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VehicleEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(String),
      );
    }
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VehicleEvidenceDto object, {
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
    required VehicleEvidenceDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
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
  VehicleEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VehicleEvidenceDtoBuilder();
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
