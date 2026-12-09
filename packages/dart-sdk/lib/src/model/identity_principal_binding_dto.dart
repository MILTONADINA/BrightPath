//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_principal_binding_dto.g.dart';

/// IdentityPrincipalBindingDto
///
/// Properties:
/// * [intentId]
/// * [ceremonyRef] - Opaque ceremony reference (invitation or linking proof)
@BuiltValue()
abstract class IdentityPrincipalBindingDto
    implements
        Built<IdentityPrincipalBindingDto, IdentityPrincipalBindingDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Opaque ceremony reference (invitation or linking proof)
  @BuiltValueField(wireName: r'ceremony_ref')
  String get ceremonyRef;

  IdentityPrincipalBindingDto._();

  factory IdentityPrincipalBindingDto([
    void updates(IdentityPrincipalBindingDtoBuilder b),
  ]) = _$IdentityPrincipalBindingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityPrincipalBindingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityPrincipalBindingDto> get serializer =>
      _$IdentityPrincipalBindingDtoSerializer();
}

class _$IdentityPrincipalBindingDtoSerializer
    implements PrimitiveSerializer<IdentityPrincipalBindingDto> {
  @override
  final Iterable<Type> types = const [
    IdentityPrincipalBindingDto,
    _$IdentityPrincipalBindingDto,
  ];

  @override
  final String wireName = r'IdentityPrincipalBindingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityPrincipalBindingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'ceremony_ref';
    yield serializers.serialize(
      object.ceremonyRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityPrincipalBindingDto object, {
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
    required IdentityPrincipalBindingDtoBuilder result,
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
        case r'ceremony_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityPrincipalBindingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityPrincipalBindingDtoBuilder();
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
