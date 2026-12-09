//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_return_dto.g.dart';

/// RecordReturnDto
///
/// Properties:
/// * [intentId] - Client-generated idempotency key for this return
/// * [leaveId] - The departed leave this return closes
/// * [arrivedAt] - Observed arrival time (ISO 8601), not the expected return time
@BuiltValue()
abstract class RecordReturnDto
    implements Built<RecordReturnDto, RecordReturnDtoBuilder> {
  /// Client-generated idempotency key for this return
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The departed leave this return closes
  @BuiltValueField(wireName: r'leave_id')
  String get leaveId;

  /// Observed arrival time (ISO 8601), not the expected return time
  @BuiltValueField(wireName: r'arrived_at')
  String get arrivedAt;

  RecordReturnDto._();

  factory RecordReturnDto([void updates(RecordReturnDtoBuilder b)]) =
      _$RecordReturnDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordReturnDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordReturnDto> get serializer =>
      _$RecordReturnDtoSerializer();
}

class _$RecordReturnDtoSerializer
    implements PrimitiveSerializer<RecordReturnDto> {
  @override
  final Iterable<Type> types = const [RecordReturnDto, _$RecordReturnDto];

  @override
  final String wireName = r'RecordReturnDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordReturnDto object, {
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
    yield r'arrived_at';
    yield serializers.serialize(
      object.arrivedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordReturnDto object, {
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
    required RecordReturnDtoBuilder result,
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
        case r'arrived_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.arrivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordReturnDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordReturnDtoBuilder();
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
