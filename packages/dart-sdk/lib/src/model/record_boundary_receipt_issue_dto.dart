//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_receipt_issue_dto.g.dart';

/// RecordBoundaryReceiptIssueDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same receipt
/// * [paymentId] - The settlement (payment) the receipt evidences
@BuiltValue()
abstract class RecordBoundaryReceiptIssueDto
    implements
        Built<
          RecordBoundaryReceiptIssueDto,
          RecordBoundaryReceiptIssueDtoBuilder
        > {
  /// Client intent; a replay returns the same receipt
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The settlement (payment) the receipt evidences
  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  RecordBoundaryReceiptIssueDto._();

  factory RecordBoundaryReceiptIssueDto([
    void updates(RecordBoundaryReceiptIssueDtoBuilder b),
  ]) = _$RecordBoundaryReceiptIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryReceiptIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryReceiptIssueDto> get serializer =>
      _$RecordBoundaryReceiptIssueDtoSerializer();
}

class _$RecordBoundaryReceiptIssueDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryReceiptIssueDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryReceiptIssueDto,
    _$RecordBoundaryReceiptIssueDto,
  ];

  @override
  final String wireName = r'RecordBoundaryReceiptIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryReceiptIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'payment_id';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryReceiptIssueDto object, {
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
    required RecordBoundaryReceiptIssueDtoBuilder result,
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
        case r'payment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryReceiptIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryReceiptIssueDtoBuilder();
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
