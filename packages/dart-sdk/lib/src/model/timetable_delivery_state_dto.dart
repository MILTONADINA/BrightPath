//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_delivery_state_dto.g.dart';

/// TimetableDeliveryStateDto
///
/// Properties:
/// * [id]
/// * [recipientId]
/// * [state]
/// * [attemptCount]
/// * [lastFailureCode]
/// * [updatedAt]
@BuiltValue()
abstract class TimetableDeliveryStateDto
    implements
        Built<TimetableDeliveryStateDto, TimetableDeliveryStateDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'attempt_count')
  int get attemptCount;

  @BuiltValueField(wireName: r'last_failure_code')
  String? get lastFailureCode;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  TimetableDeliveryStateDto._();

  factory TimetableDeliveryStateDto([
    void updates(TimetableDeliveryStateDtoBuilder b),
  ]) = _$TimetableDeliveryStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableDeliveryStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableDeliveryStateDto> get serializer =>
      _$TimetableDeliveryStateDtoSerializer();
}

class _$TimetableDeliveryStateDtoSerializer
    implements PrimitiveSerializer<TimetableDeliveryStateDto> {
  @override
  final Iterable<Type> types = const [
    TimetableDeliveryStateDto,
    _$TimetableDeliveryStateDto,
  ];

  @override
  final String wireName = r'TimetableDeliveryStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableDeliveryStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'attempt_count';
    yield serializers.serialize(
      object.attemptCount,
      specifiedType: const FullType(int),
    );
    yield r'last_failure_code';
    yield object.lastFailureCode == null
        ? null
        : serializers.serialize(
            object.lastFailureCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableDeliveryStateDto object, {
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
    required TimetableDeliveryStateDtoBuilder result,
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
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'attempt_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.attemptCount = valueDes;
          break;
        case r'last_failure_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lastFailureCode = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableDeliveryStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableDeliveryStateDtoBuilder();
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
