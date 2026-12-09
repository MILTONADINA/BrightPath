//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_hearing_receipt_view.g.dart';

/// ConductHearingReceiptView
///
/// Properties:
/// * [receiptId]
/// * [receiptKind]
/// * [replayed]
@BuiltValue()
abstract class ConductHearingReceiptView
    implements
        Built<ConductHearingReceiptView, ConductHearingReceiptViewBuilder> {
  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'receipt_kind')
  String get receiptKind;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductHearingReceiptView._();

  factory ConductHearingReceiptView([
    void updates(ConductHearingReceiptViewBuilder b),
  ]) = _$ConductHearingReceiptView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductHearingReceiptViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductHearingReceiptView> get serializer =>
      _$ConductHearingReceiptViewSerializer();
}

class _$ConductHearingReceiptViewSerializer
    implements PrimitiveSerializer<ConductHearingReceiptView> {
  @override
  final Iterable<Type> types = const [
    ConductHearingReceiptView,
    _$ConductHearingReceiptView,
  ];

  @override
  final String wireName = r'ConductHearingReceiptView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductHearingReceiptView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'receipt_kind';
    yield serializers.serialize(
      object.receiptKind,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductHearingReceiptView object, {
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
    required ConductHearingReceiptViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'receipt_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptKind = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductHearingReceiptView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductHearingReceiptViewBuilder();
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
