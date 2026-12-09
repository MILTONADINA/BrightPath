//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_departure_dto.g.dart';

/// RecordDepartureDto
///
/// Properties:
/// * [intentId] - Client-generated idempotency key for this departure
/// * [leaveId] - The approved leave this departure belongs to
/// * [departedAt] - Observed departure time (ISO 8601)
/// * [recipientName] - Name of the person who received the learner
/// * [recipientRelationship] - Relationship of the recipient to the learner
@BuiltValue()
abstract class RecordDepartureDto
    implements Built<RecordDepartureDto, RecordDepartureDtoBuilder> {
  /// Client-generated idempotency key for this departure
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The approved leave this departure belongs to
  @BuiltValueField(wireName: r'leave_id')
  String get leaveId;

  /// Observed departure time (ISO 8601)
  @BuiltValueField(wireName: r'departed_at')
  String get departedAt;

  /// Name of the person who received the learner
  @BuiltValueField(wireName: r'recipient_name')
  String get recipientName;

  /// Relationship of the recipient to the learner
  @BuiltValueField(wireName: r'recipient_relationship')
  String get recipientRelationship;

  RecordDepartureDto._();

  factory RecordDepartureDto([void updates(RecordDepartureDtoBuilder b)]) =
      _$RecordDepartureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordDepartureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordDepartureDto> get serializer =>
      _$RecordDepartureDtoSerializer();
}

class _$RecordDepartureDtoSerializer
    implements PrimitiveSerializer<RecordDepartureDto> {
  @override
  final Iterable<Type> types = const [RecordDepartureDto, _$RecordDepartureDto];

  @override
  final String wireName = r'RecordDepartureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordDepartureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'leave_id';
    yield serializers.serialize(
      object.leaveId,
      specifiedType: const FullType(String),
    );
    yield r'departed_at';
    yield serializers.serialize(
      object.departedAt,
      specifiedType: const FullType(String),
    );
    yield r'recipient_name';
    yield serializers.serialize(
      object.recipientName,
      specifiedType: const FullType(String),
    );
    yield r'recipient_relationship';
    yield serializers.serialize(
      object.recipientRelationship,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordDepartureDto object, {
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
    required RecordDepartureDtoBuilder result,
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
        case r'leave_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveId = valueDes;
          break;
        case r'departed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departedAt = valueDes;
          break;
        case r'recipient_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientName = valueDes;
          break;
        case r'recipient_relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRelationship = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordDepartureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordDepartureDtoBuilder();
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
