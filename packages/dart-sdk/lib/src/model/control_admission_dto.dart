//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'control_admission_dto.g.dart';

/// ControlAdmissionDto
///
/// Properties:
/// * [intentId]
/// * [requestId]
/// * [actorRef] - Audit attribution only (review F4). The resolved operator session must name the same principal.
/// * [document] - The exact signed document bytes (UTF-8 text). Signature, provenance and catalogue are verified against the installed boot policy; the digest of these bytes must equal the one bound to the operator session.
@BuiltValue()
abstract class ControlAdmissionDto
    implements Built<ControlAdmissionDto, ControlAdmissionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  /// Audit attribution only (review F4). The resolved operator session must name the same principal.
  @BuiltValueField(wireName: r'actor_ref')
  String get actorRef;

  /// The exact signed document bytes (UTF-8 text). Signature, provenance and catalogue are verified against the installed boot policy; the digest of these bytes must equal the one bound to the operator session.
  @BuiltValueField(wireName: r'document')
  String get document;

  ControlAdmissionDto._();

  factory ControlAdmissionDto([void updates(ControlAdmissionDtoBuilder b)]) =
      _$ControlAdmissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ControlAdmissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ControlAdmissionDto> get serializer =>
      _$ControlAdmissionDtoSerializer();
}

class _$ControlAdmissionDtoSerializer
    implements PrimitiveSerializer<ControlAdmissionDto> {
  @override
  final Iterable<Type> types = const [
    ControlAdmissionDto,
    _$ControlAdmissionDto,
  ];

  @override
  final String wireName = r'ControlAdmissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ControlAdmissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    yield r'actor_ref';
    yield serializers.serialize(
      object.actorRef,
      specifiedType: const FullType(String),
    );
    yield r'document';
    yield serializers.serialize(
      object.document,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ControlAdmissionDto object, {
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
    required ControlAdmissionDtoBuilder result,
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
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
          break;
        case r'actor_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorRef = valueDes;
          break;
        case r'document':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.document = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ControlAdmissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ControlAdmissionDtoBuilder();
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
