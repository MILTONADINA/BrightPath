//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_evidence_dto.g.dart';

/// RequestEvidenceDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [purpose] - Approved evidence purpose, e.g. BIRTH_CERTIFICATE
@BuiltValue()
abstract class RequestEvidenceDto
    implements Built<RequestEvidenceDto, RequestEvidenceDtoBuilder> {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Approved evidence purpose, e.g. BIRTH_CERTIFICATE
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  RequestEvidenceDto._();

  factory RequestEvidenceDto([void updates(RequestEvidenceDtoBuilder b)]) =
      _$RequestEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestEvidenceDto> get serializer =>
      _$RequestEvidenceDtoSerializer();
}

class _$RequestEvidenceDtoSerializer
    implements PrimitiveSerializer<RequestEvidenceDto> {
  @override
  final Iterable<Type> types = const [RequestEvidenceDto, _$RequestEvidenceDto];

  @override
  final String wireName = r'RequestEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RequestEvidenceDto object, {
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
    required RequestEvidenceDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RequestEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestEvidenceDtoBuilder();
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
