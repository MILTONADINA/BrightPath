//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reject_leave_request_dto.g.dart';

/// RejectLeaveRequestDto
///
/// Properties:
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
/// * [reason] - Reason for rejecting the leave request
@BuiltValue()
abstract class RejectLeaveRequestDto
    implements Built<RejectLeaveRequestDto, RejectLeaveRequestDtoBuilder> {
  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Reason for rejecting the leave request
  @BuiltValueField(wireName: r'reason')
  String get reason;

  RejectLeaveRequestDto._();

  factory RejectLeaveRequestDto([
    void updates(RejectLeaveRequestDtoBuilder b),
  ]) = _$RejectLeaveRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RejectLeaveRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RejectLeaveRequestDto> get serializer =>
      _$RejectLeaveRequestDtoSerializer();
}

class _$RejectLeaveRequestDtoSerializer
    implements PrimitiveSerializer<RejectLeaveRequestDto> {
  @override
  final Iterable<Type> types = const [
    RejectLeaveRequestDto,
    _$RejectLeaveRequestDto,
  ];

  @override
  final String wireName = r'RejectLeaveRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RejectLeaveRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RejectLeaveRequestDto object, {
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
    required RejectLeaveRequestDtoBuilder result,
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
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RejectLeaveRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RejectLeaveRequestDtoBuilder();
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
