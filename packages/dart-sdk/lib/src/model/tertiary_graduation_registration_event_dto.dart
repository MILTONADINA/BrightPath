//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_registration_event_dto.g.dart';

/// TertiaryGraduationRegistrationEventDto
///
/// Properties:
/// * [id]
/// * [event] - REGISTERED or CANCELLED
/// * [reason]
/// * [createdAt]
@BuiltValue()
abstract class TertiaryGraduationRegistrationEventDto
    implements
        Built<
          TertiaryGraduationRegistrationEventDto,
          TertiaryGraduationRegistrationEventDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// REGISTERED or CANCELLED
  @BuiltValueField(wireName: r'event')
  String get event;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TertiaryGraduationRegistrationEventDto._();

  factory TertiaryGraduationRegistrationEventDto([
    void updates(TertiaryGraduationRegistrationEventDtoBuilder b),
  ]) = _$TertiaryGraduationRegistrationEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationRegistrationEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationRegistrationEventDto> get serializer =>
      _$TertiaryGraduationRegistrationEventDtoSerializer();
}

class _$TertiaryGraduationRegistrationEventDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationRegistrationEventDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationRegistrationEventDto,
    _$TertiaryGraduationRegistrationEventDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationRegistrationEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationRegistrationEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'event';
    yield serializers.serialize(
      object.event,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationRegistrationEventDto object, {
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
    required TertiaryGraduationRegistrationEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'event':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.event = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationRegistrationEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationRegistrationEventDtoBuilder();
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
