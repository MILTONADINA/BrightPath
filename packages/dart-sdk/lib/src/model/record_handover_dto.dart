//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_handover_dto.g.dart';

/// RecordHandoverDto
///
/// Properties:
/// * [intentId] - Client-generated idempotency key for this handover
/// * [leaveId] - The departed leave being handed over
/// * [recipientAuthorizationId] - Active recipient authorization that the handover is made to
/// * [handedOverAt] - Observed handover time (ISO 8601)
/// * [evidenceRef] - Reference to the minimum evidence kept for the handover (no contact data)
@BuiltValue()
abstract class RecordHandoverDto
    implements Built<RecordHandoverDto, RecordHandoverDtoBuilder> {
  /// Client-generated idempotency key for this handover
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The departed leave being handed over
  @BuiltValueField(wireName: r'leave_id')
  String get leaveId;

  /// Active recipient authorization that the handover is made to
  @BuiltValueField(wireName: r'recipient_authorization_id')
  String get recipientAuthorizationId;

  /// Observed handover time (ISO 8601)
  @BuiltValueField(wireName: r'handed_over_at')
  String get handedOverAt;

  /// Reference to the minimum evidence kept for the handover (no contact data)
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  RecordHandoverDto._();

  factory RecordHandoverDto([void updates(RecordHandoverDtoBuilder b)]) =
      _$RecordHandoverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordHandoverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordHandoverDto> get serializer =>
      _$RecordHandoverDtoSerializer();
}

class _$RecordHandoverDtoSerializer
    implements PrimitiveSerializer<RecordHandoverDto> {
  @override
  final Iterable<Type> types = const [RecordHandoverDto, _$RecordHandoverDto];

  @override
  final String wireName = r'RecordHandoverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordHandoverDto object, {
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
    yield r'recipient_authorization_id';
    yield serializers.serialize(
      object.recipientAuthorizationId,
      specifiedType: const FullType(String),
    );
    yield r'handed_over_at';
    yield serializers.serialize(
      object.handedOverAt,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordHandoverDto object, {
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
    required RecordHandoverDtoBuilder result,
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
        case r'recipient_authorization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientAuthorizationId = valueDes;
          break;
        case r'handed_over_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handedOverAt = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordHandoverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordHandoverDtoBuilder();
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
