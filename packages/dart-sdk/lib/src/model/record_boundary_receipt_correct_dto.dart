//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_receipt_correct_dto.g.dart';

/// RecordBoundaryReceiptCorrectDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same correction
/// * [reason]
@BuiltValue()
abstract class RecordBoundaryReceiptCorrectDto
    implements
        Built<
          RecordBoundaryReceiptCorrectDto,
          RecordBoundaryReceiptCorrectDtoBuilder
        > {
  /// Client intent; a replay returns the same correction
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  RecordBoundaryReceiptCorrectDto._();

  factory RecordBoundaryReceiptCorrectDto([
    void updates(RecordBoundaryReceiptCorrectDtoBuilder b),
  ]) = _$RecordBoundaryReceiptCorrectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryReceiptCorrectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryReceiptCorrectDto> get serializer =>
      _$RecordBoundaryReceiptCorrectDtoSerializer();
}

class _$RecordBoundaryReceiptCorrectDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryReceiptCorrectDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryReceiptCorrectDto,
    _$RecordBoundaryReceiptCorrectDto,
  ];

  @override
  final String wireName = r'RecordBoundaryReceiptCorrectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryReceiptCorrectDto object, {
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
    RecordBoundaryReceiptCorrectDto object, {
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
    required RecordBoundaryReceiptCorrectDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  RecordBoundaryReceiptCorrectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryReceiptCorrectDtoBuilder();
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
