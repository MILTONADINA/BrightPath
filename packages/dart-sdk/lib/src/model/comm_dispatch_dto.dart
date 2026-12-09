//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_dispatch_dto.g.dart';

/// CommDispatchDto
///
/// Properties:
/// * [intentId] - Idempotency key. A replay by the same sender returns the same message and operation refs.
/// * [messageRef] - Stored conversation message owned by the sender
/// * [audienceRef] - Backend-held audience; school, purpose, locale and relationships are server-resolved
/// * [channels] - Channels to dispatch on; each is admitted separately
@BuiltValue()
abstract class CommDispatchDto
    implements Built<CommDispatchDto, CommDispatchDtoBuilder> {
  /// Idempotency key. A replay by the same sender returns the same message and operation refs.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Stored conversation message owned by the sender
  @BuiltValueField(wireName: r'message_ref')
  String get messageRef;

  /// Backend-held audience; school, purpose, locale and relationships are server-resolved
  @BuiltValueField(wireName: r'audience_ref')
  String get audienceRef;

  /// Channels to dispatch on; each is admitted separately
  @BuiltValueField(wireName: r'channels')
  BuiltList<CommDispatchDtoChannelsEnum> get channels;
  // enum channelsEnum {  sms,  };

  CommDispatchDto._();

  factory CommDispatchDto([void updates(CommDispatchDtoBuilder b)]) =
      _$CommDispatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommDispatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommDispatchDto> get serializer =>
      _$CommDispatchDtoSerializer();
}

class _$CommDispatchDtoSerializer
    implements PrimitiveSerializer<CommDispatchDto> {
  @override
  final Iterable<Type> types = const [CommDispatchDto, _$CommDispatchDto];

  @override
  final String wireName = r'CommDispatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommDispatchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'message_ref';
    yield serializers.serialize(
      object.messageRef,
      specifiedType: const FullType(String),
    );
    yield r'audience_ref';
    yield serializers.serialize(
      object.audienceRef,
      specifiedType: const FullType(String),
    );
    yield r'channels';
    yield serializers.serialize(
      object.channels,
      specifiedType: const FullType(BuiltList, [
        FullType(CommDispatchDtoChannelsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommDispatchDto object, {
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
    required CommDispatchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'message_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.messageRef = valueDes;
          break;
        case r'audience_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.audienceRef = valueDes;
          break;
        case r'channels':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(CommDispatchDtoChannelsEnum),
            ]),
          ) as BuiltList<CommDispatchDtoChannelsEnum>;
          result.channels.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommDispatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommDispatchDtoBuilder();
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

class CommDispatchDtoChannelsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sms')
  static const CommDispatchDtoChannelsEnum sms =
      _$commDispatchDtoChannelsEnum_sms;

  static Serializer<CommDispatchDtoChannelsEnum> get serializer =>
      _$commDispatchDtoChannelsEnumSerializer;

  const CommDispatchDtoChannelsEnum._(String name) : super(name);

  static BuiltSet<CommDispatchDtoChannelsEnum> get values =>
      _$commDispatchDtoChannelsEnumValues;
  static CommDispatchDtoChannelsEnum valueOf(String name) =>
      _$commDispatchDtoChannelsEnumValueOf(name);
}
