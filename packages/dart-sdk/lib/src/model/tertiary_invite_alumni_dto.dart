//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_invite_alumni_dto.g.dart';

/// TertiaryInviteAlumniDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [awardId]
/// * [purpose]
/// * [recipientKind]
/// * [recipientRef] - Opaque recipient reference (no contact detail)
/// * [channel]
@BuiltValue()
abstract class TertiaryInviteAlumniDto
    implements Built<TertiaryInviteAlumniDto, TertiaryInviteAlumniDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'recipient_kind')
  String get recipientKind;

  /// Opaque recipient reference (no contact detail)
  @BuiltValueField(wireName: r'recipient_ref')
  String get recipientRef;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  TertiaryInviteAlumniDto._();

  factory TertiaryInviteAlumniDto([
    void updates(TertiaryInviteAlumniDtoBuilder b),
  ]) = _$TertiaryInviteAlumniDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryInviteAlumniDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryInviteAlumniDto> get serializer =>
      _$TertiaryInviteAlumniDtoSerializer();
}

class _$TertiaryInviteAlumniDtoSerializer
    implements PrimitiveSerializer<TertiaryInviteAlumniDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryInviteAlumniDto,
    _$TertiaryInviteAlumniDto,
  ];

  @override
  final String wireName = r'TertiaryInviteAlumniDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryInviteAlumniDto object, {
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
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'recipient_kind';
    yield serializers.serialize(
      object.recipientKind,
      specifiedType: const FullType(String),
    );
    yield r'recipient_ref';
    yield serializers.serialize(
      object.recipientRef,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryInviteAlumniDto object, {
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
    required TertiaryInviteAlumniDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'recipient_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientKind = valueDes;
          break;
        case r'recipient_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRef = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryInviteAlumniDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryInviteAlumniDtoBuilder();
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
