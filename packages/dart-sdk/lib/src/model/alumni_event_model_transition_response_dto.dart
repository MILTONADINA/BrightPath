//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_transition_response_dto.g.dart';

/// AlumniEventModelTransitionResponseDto
///
/// Properties:
/// * [transitionId]
/// * [receiptId]
/// * [reservationId]
/// * [guestId]
/// * [fromState]
/// * [toState]
/// * [kind]
/// * [eventVersion]
/// * [occurredAt]
/// * [occurredLocal]
/// * [intentId]
@BuiltValue()
abstract class AlumniEventModelTransitionResponseDto
    implements
        Built<
          AlumniEventModelTransitionResponseDto,
          AlumniEventModelTransitionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'transition_id')
  String get transitionId;

  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'guest_id')
  String? get guestId;

  @BuiltValueField(wireName: r'from_state')
  String? get fromState;

  @BuiltValueField(wireName: r'to_state')
  String get toState;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  @BuiltValueField(wireName: r'occurred_local')
  String get occurredLocal;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AlumniEventModelTransitionResponseDto._();

  factory AlumniEventModelTransitionResponseDto([
    void updates(AlumniEventModelTransitionResponseDtoBuilder b),
  ]) = _$AlumniEventModelTransitionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelTransitionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelTransitionResponseDto> get serializer =>
      _$AlumniEventModelTransitionResponseDtoSerializer();
}

class _$AlumniEventModelTransitionResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelTransitionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelTransitionResponseDto,
    _$AlumniEventModelTransitionResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelTransitionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelTransitionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transition_id';
    yield serializers.serialize(
      object.transitionId,
      specifiedType: const FullType(String),
    );
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'guest_id';
    yield object.guestId == null
        ? null
        : serializers.serialize(
            object.guestId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'from_state';
    yield object.fromState == null
        ? null
        : serializers.serialize(
            object.fromState,
            specifiedType: const FullType.nullable(String),
          );
    yield r'to_state';
    yield serializers.serialize(
      object.toState,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'occurred_local';
    yield serializers.serialize(
      object.occurredLocal,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelTransitionResponseDto object, {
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
    required AlumniEventModelTransitionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transitionId = valueDes;
          break;
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'reservation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'guest_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guestId = valueDes;
          break;
        case r'from_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fromState = valueDes;
          break;
        case r'to_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toState = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'event_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.eventVersion = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
          break;
        case r'occurred_local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.occurredLocal = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelTransitionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelTransitionResponseDtoBuilder();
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
