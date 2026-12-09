//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_authority_transition_dto.g.dart';

/// IdentityAuthorityTransitionDto
///
/// Properties:
/// * [intentId]
/// * [effectiveAt] - Instant the adult authority model applies
/// * [jurisdictionRef] - Opaque jurisdiction rule reference
@BuiltValue()
abstract class IdentityAuthorityTransitionDto
    implements
        Built<
          IdentityAuthorityTransitionDto,
          IdentityAuthorityTransitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Instant the adult authority model applies
  @BuiltValueField(wireName: r'effective_at')
  String get effectiveAt;

  /// Opaque jurisdiction rule reference
  @BuiltValueField(wireName: r'jurisdiction_ref')
  String get jurisdictionRef;

  IdentityAuthorityTransitionDto._();

  factory IdentityAuthorityTransitionDto([
    void updates(IdentityAuthorityTransitionDtoBuilder b),
  ]) = _$IdentityAuthorityTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityAuthorityTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityAuthorityTransitionDto> get serializer =>
      _$IdentityAuthorityTransitionDtoSerializer();
}

class _$IdentityAuthorityTransitionDtoSerializer
    implements PrimitiveSerializer<IdentityAuthorityTransitionDto> {
  @override
  final Iterable<Type> types = const [
    IdentityAuthorityTransitionDto,
    _$IdentityAuthorityTransitionDto,
  ];

  @override
  final String wireName = r'IdentityAuthorityTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityAuthorityTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction_ref';
    yield serializers.serialize(
      object.jurisdictionRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityAuthorityTransitionDto object, {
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
    required IdentityAuthorityTransitionDtoBuilder result,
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
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveAt = valueDes;
          break;
        case r'jurisdiction_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdictionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityAuthorityTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityAuthorityTransitionDtoBuilder();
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
