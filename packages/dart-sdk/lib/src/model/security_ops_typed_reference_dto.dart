//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_typed_reference_dto.g.dart';

/// SecurityOpsTypedReferenceDto
///
/// Properties:
/// * [kind]
/// * [reference]
@BuiltValue()
abstract class SecurityOpsTypedReferenceDto
    implements
        Built<
          SecurityOpsTypedReferenceDto,
          SecurityOpsTypedReferenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'reference')
  String get reference;

  SecurityOpsTypedReferenceDto._();

  factory SecurityOpsTypedReferenceDto([
    void updates(SecurityOpsTypedReferenceDtoBuilder b),
  ]) = _$SecurityOpsTypedReferenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsTypedReferenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsTypedReferenceDto> get serializer =>
      _$SecurityOpsTypedReferenceDtoSerializer();
}

class _$SecurityOpsTypedReferenceDtoSerializer
    implements PrimitiveSerializer<SecurityOpsTypedReferenceDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsTypedReferenceDto,
    _$SecurityOpsTypedReferenceDto,
  ];

  @override
  final String wireName = r'SecurityOpsTypedReferenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsTypedReferenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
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
    SecurityOpsTypedReferenceDto object, {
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
    required SecurityOpsTypedReferenceDtoBuilder result,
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
  SecurityOpsTypedReferenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsTypedReferenceDtoBuilder();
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
