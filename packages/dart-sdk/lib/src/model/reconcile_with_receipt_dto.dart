//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reconcile_with_receipt_dto.g.dart';

/// ReconcileWithReceiptDto
///
/// Properties:
/// * [receiptNumber] - Receipt number to reconcile against
@BuiltValue()
abstract class ReconcileWithReceiptDto
    implements Built<ReconcileWithReceiptDto, ReconcileWithReceiptDtoBuilder> {
  /// Receipt number to reconcile against
  @BuiltValueField(wireName: r'receiptNumber')
  String get receiptNumber;

  ReconcileWithReceiptDto._();

  factory ReconcileWithReceiptDto([
    void updates(ReconcileWithReceiptDtoBuilder b),
  ]) = _$ReconcileWithReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReconcileWithReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReconcileWithReceiptDto> get serializer =>
      _$ReconcileWithReceiptDtoSerializer();
}

class _$ReconcileWithReceiptDtoSerializer
    implements PrimitiveSerializer<ReconcileWithReceiptDto> {
  @override
  final Iterable<Type> types = const [
    ReconcileWithReceiptDto,
    _$ReconcileWithReceiptDto,
  ];

  @override
  final String wireName = r'ReconcileWithReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReconcileWithReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'receiptNumber';
    yield serializers.serialize(
      object.receiptNumber,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReconcileWithReceiptDto object, {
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
    required ReconcileWithReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'receiptNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReconcileWithReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReconcileWithReceiptDtoBuilder();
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
