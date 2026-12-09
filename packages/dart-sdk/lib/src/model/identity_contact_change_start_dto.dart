//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_contact_change_start_dto.g.dart';

/// IdentityContactChangeStartDto
///
/// Properties:
/// * [intentId]
/// * [channel]
/// * [newContact] - New email (channel email) or E.164 number (channel phone)
/// * [oldChannelLost] - The old channel is lost: prove it by operator-assisted evidence instead of a code
@BuiltValue()
abstract class IdentityContactChangeStartDto
    implements
        Built<
          IdentityContactChangeStartDto,
          IdentityContactChangeStartDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'channel')
  IdentityContactChangeStartDtoChannelEnum get channel;
  // enum channelEnum {  email,  phone,  };

  /// New email (channel email) or E.164 number (channel phone)
  @BuiltValueField(wireName: r'new_contact')
  String get newContact;

  /// The old channel is lost: prove it by operator-assisted evidence instead of a code
  @BuiltValueField(wireName: r'old_channel_lost')
  bool? get oldChannelLost;

  IdentityContactChangeStartDto._();

  factory IdentityContactChangeStartDto([
    void updates(IdentityContactChangeStartDtoBuilder b),
  ]) = _$IdentityContactChangeStartDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityContactChangeStartDtoBuilder b) =>
      b..oldChannelLost = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityContactChangeStartDto> get serializer =>
      _$IdentityContactChangeStartDtoSerializer();
}

class _$IdentityContactChangeStartDtoSerializer
    implements PrimitiveSerializer<IdentityContactChangeStartDto> {
  @override
  final Iterable<Type> types = const [
    IdentityContactChangeStartDto,
    _$IdentityContactChangeStartDto,
  ];

  @override
  final String wireName = r'IdentityContactChangeStartDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityContactChangeStartDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(IdentityContactChangeStartDtoChannelEnum),
    );
    yield r'new_contact';
    yield serializers.serialize(
      object.newContact,
      specifiedType: const FullType(String),
    );
    if (object.oldChannelLost != null) {
      yield r'old_channel_lost';
      yield serializers.serialize(
        object.oldChannelLost,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityContactChangeStartDto object, {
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
    required IdentityContactChangeStartDtoBuilder result,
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
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityContactChangeStartDtoChannelEnum,
                    ),
                  )
                  as IdentityContactChangeStartDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'new_contact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newContact = valueDes;
          break;
        case r'old_channel_lost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.oldChannelLost = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityContactChangeStartDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityContactChangeStartDtoBuilder();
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

class IdentityContactChangeStartDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const IdentityContactChangeStartDtoChannelEnum email =
      _$identityContactChangeStartDtoChannelEnum_email;
  @BuiltValueEnumConst(wireName: r'phone')
  static const IdentityContactChangeStartDtoChannelEnum phone =
      _$identityContactChangeStartDtoChannelEnum_phone;

  static Serializer<IdentityContactChangeStartDtoChannelEnum> get serializer =>
      _$identityContactChangeStartDtoChannelEnumSerializer;

  const IdentityContactChangeStartDtoChannelEnum._(String name) : super(name);

  static BuiltSet<IdentityContactChangeStartDtoChannelEnum> get values =>
      _$identityContactChangeStartDtoChannelEnumValues;
  static IdentityContactChangeStartDtoChannelEnum valueOf(String name) =>
      _$identityContactChangeStartDtoChannelEnumValueOf(name);
}
