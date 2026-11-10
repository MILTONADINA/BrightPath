//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_invoice_correction_dto.g.dart';

/// DecideInvoiceCorrectionDto
///
/// Properties:
/// * [note] - Optional note kept with the approval decision.
@BuiltValue()
abstract class DecideInvoiceCorrectionDto
    implements
        Built<DecideInvoiceCorrectionDto, DecideInvoiceCorrectionDtoBuilder> {
  /// Optional note kept with the approval decision.
  @BuiltValueField(wireName: r'note')
  String? get note;

  DecideInvoiceCorrectionDto._();

  factory DecideInvoiceCorrectionDto([
    void updates(DecideInvoiceCorrectionDtoBuilder b),
  ]) = _$DecideInvoiceCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideInvoiceCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideInvoiceCorrectionDto> get serializer =>
      _$DecideInvoiceCorrectionDtoSerializer();
}

class _$DecideInvoiceCorrectionDtoSerializer
    implements PrimitiveSerializer<DecideInvoiceCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    DecideInvoiceCorrectionDto,
    _$DecideInvoiceCorrectionDto,
  ];

  @override
  final String wireName = r'DecideInvoiceCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideInvoiceCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.note != null) {
      yield r'note';
      yield serializers.serialize(
        object.note,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DecideInvoiceCorrectionDto object, {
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
    required DecideInvoiceCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'note':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.note = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecideInvoiceCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideInvoiceCorrectionDtoBuilder();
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
