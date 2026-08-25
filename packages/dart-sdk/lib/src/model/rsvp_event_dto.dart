//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rsvp_event_dto.g.dart';

/// RsvpEventDto
///
/// Properties:
/// * [status] - The caller's RSVP response for the event
@BuiltValue()
abstract class RsvpEventDto
    implements Built<RsvpEventDto, RsvpEventDtoBuilder> {
  /// The caller's RSVP response for the event
  @BuiltValueField(wireName: r'status')
  RsvpEventDtoStatusEnum get status;
  // enum statusEnum {  going,  not_going,  maybe,  pending,  };

  RsvpEventDto._();

  factory RsvpEventDto([void updates(RsvpEventDtoBuilder b)]) = _$RsvpEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RsvpEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RsvpEventDto> get serializer => _$RsvpEventDtoSerializer();
}

class _$RsvpEventDtoSerializer implements PrimitiveSerializer<RsvpEventDto> {
  @override
  final Iterable<Type> types = const [RsvpEventDto, _$RsvpEventDto];

  @override
  final String wireName = r'RsvpEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RsvpEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RsvpEventDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RsvpEventDto object, {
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
    required RsvpEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RsvpEventDtoStatusEnum),
                  )
                  as RsvpEventDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RsvpEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RsvpEventDtoBuilder();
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

class RsvpEventDtoStatusEnum extends EnumClass {
  /// The caller's RSVP response for the event
  @BuiltValueEnumConst(wireName: r'going')
  static const RsvpEventDtoStatusEnum going = _$rsvpEventDtoStatusEnum_going;

  /// The caller's RSVP response for the event
  @BuiltValueEnumConst(wireName: r'not_going')
  static const RsvpEventDtoStatusEnum notGoing =
      _$rsvpEventDtoStatusEnum_notGoing;

  /// The caller's RSVP response for the event
  @BuiltValueEnumConst(wireName: r'maybe')
  static const RsvpEventDtoStatusEnum maybe = _$rsvpEventDtoStatusEnum_maybe;

  /// The caller's RSVP response for the event
  @BuiltValueEnumConst(wireName: r'pending')
  static const RsvpEventDtoStatusEnum pending =
      _$rsvpEventDtoStatusEnum_pending;

  static Serializer<RsvpEventDtoStatusEnum> get serializer =>
      _$rsvpEventDtoStatusEnumSerializer;

  const RsvpEventDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RsvpEventDtoStatusEnum> get values =>
      _$rsvpEventDtoStatusEnumValues;
  static RsvpEventDtoStatusEnum valueOf(String name) =>
      _$rsvpEventDtoStatusEnumValueOf(name);
}
