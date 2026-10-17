//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancel_leave_request_dto.g.dart';

/// CancelLeaveRequestDto
///
/// Properties:
/// * [intentId] - Client intent id: a retry of the same intent returns the committed cancellation
@BuiltValue()
abstract class CancelLeaveRequestDto
    implements Built<CancelLeaveRequestDto, CancelLeaveRequestDtoBuilder> {
  /// Client intent id: a retry of the same intent returns the committed cancellation
  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  CancelLeaveRequestDto._();

  factory CancelLeaveRequestDto([
    void updates(CancelLeaveRequestDtoBuilder b),
  ]) = _$CancelLeaveRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancelLeaveRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancelLeaveRequestDto> get serializer =>
      _$CancelLeaveRequestDtoSerializer();
}

class _$CancelLeaveRequestDtoSerializer
    implements PrimitiveSerializer<CancelLeaveRequestDto> {
  @override
  final Iterable<Type> types = const [
    CancelLeaveRequestDto,
    _$CancelLeaveRequestDto,
  ];

  @override
  final String wireName = r'CancelLeaveRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancelLeaveRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.intentId != null) {
      yield r'intent_id';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CancelLeaveRequestDto object, {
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
    required CancelLeaveRequestDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CancelLeaveRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancelLeaveRequestDtoBuilder();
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
