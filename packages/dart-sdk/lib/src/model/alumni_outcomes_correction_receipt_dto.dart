//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_correction_receipt_dto.g.dart';

/// AlumniOutcomesCorrectionReceiptDto
///
/// Properties:
/// * [id]
/// * [submissionId]
/// * [receiptRef]
@BuiltValue()
abstract class AlumniOutcomesCorrectionReceiptDto
    implements
        Built<
          AlumniOutcomesCorrectionReceiptDto,
          AlumniOutcomesCorrectionReceiptDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'submission_id')
  String get submissionId;

  @BuiltValueField(wireName: r'receipt_ref')
  String get receiptRef;

  AlumniOutcomesCorrectionReceiptDto._();

  factory AlumniOutcomesCorrectionReceiptDto([
    void updates(AlumniOutcomesCorrectionReceiptDtoBuilder b),
  ]) = _$AlumniOutcomesCorrectionReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesCorrectionReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesCorrectionReceiptDto> get serializer =>
      _$AlumniOutcomesCorrectionReceiptDtoSerializer();
}

class _$AlumniOutcomesCorrectionReceiptDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesCorrectionReceiptDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesCorrectionReceiptDto,
    _$AlumniOutcomesCorrectionReceiptDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesCorrectionReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesCorrectionReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'submission_id';
    yield serializers.serialize(
      object.submissionId,
      specifiedType: const FullType(String),
    );
    yield r'receipt_ref';
    yield serializers.serialize(
      object.receiptRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesCorrectionReceiptDto object, {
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
    required AlumniOutcomesCorrectionReceiptDtoBuilder result,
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
        case r'submission_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.submissionId = valueDes;
          break;
        case r'receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesCorrectionReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesCorrectionReceiptDtoBuilder();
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
