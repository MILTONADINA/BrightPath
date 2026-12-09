//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_register_ceremony_dto.g.dart';

/// TertiaryRegisterCeremonyDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [awardId] - The award of the participant
/// * [audience] - Audience the participant claims; must be the ceremony audience
@BuiltValue()
abstract class TertiaryRegisterCeremonyDto
    implements
        Built<TertiaryRegisterCeremonyDto, TertiaryRegisterCeremonyDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The award of the participant
  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  /// Audience the participant claims; must be the ceremony audience
  @BuiltValueField(wireName: r'audience')
  String get audience;

  TertiaryRegisterCeremonyDto._();

  factory TertiaryRegisterCeremonyDto([
    void updates(TertiaryRegisterCeremonyDtoBuilder b),
  ]) = _$TertiaryRegisterCeremonyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegisterCeremonyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegisterCeremonyDto> get serializer =>
      _$TertiaryRegisterCeremonyDtoSerializer();
}

class _$TertiaryRegisterCeremonyDtoSerializer
    implements PrimitiveSerializer<TertiaryRegisterCeremonyDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegisterCeremonyDto,
    _$TertiaryRegisterCeremonyDto,
  ];

  @override
  final String wireName = r'TertiaryRegisterCeremonyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegisterCeremonyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'award_id';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegisterCeremonyDto object, {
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
    required TertiaryRegisterCeremonyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'award_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegisterCeremonyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegisterCeremonyDtoBuilder();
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
